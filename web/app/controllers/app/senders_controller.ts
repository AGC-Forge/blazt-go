import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as lucidErrors } from '@adonisjs/lucid'
import Campaign from '#models/campaign'
import Channel from '#models/channel'
import CampaignService, { CampaignError, nextAllowedTime } from '#services/sender/campaign_service'
import MessageSearch from '#services/search/message_search'
import AuditService from '#services/admin/audit_service'
import SenderSettingsService from '#services/sender/sender_settings'
import { audienceValidator, recipientsValidator, runCampaignValidator } from '#validators/campaign'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RECIPIENTS_PER_PAGE = 50

export default class SendersController {
  async index({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const [campaigns, devices, contactGroups, templateGroups, settings] = await Promise.all([
      Campaign.query().where('user_id', user.id).orderBy('created_at', 'desc').limit(50),
      Channel.query().where('user_id', user.id).whereNull('deleted_at').orderBy('name'),
      db
        .from('contact_groups as g')
        .leftJoin('contact_group_members as m', 'm.group_id', 'g.id')
        .where('g.user_id', user.id)
        .groupBy('g.id')
        .orderBy('g.name')
        .select('g.id', 'g.name')
        .count('m.contact_id as count'),
      db
        .from('template_groups as g')
        .leftJoin('message_templates as t', 't.group_id', 'g.id')
        .where('g.user_id', user.id)
        .groupBy('g.id')
        .orderBy('g.name')
        .select(
          'g.id',
          'g.name',
          db.raw(
            "coalesce(array_agg(distinct t.type) filter (where t.type is not null), '{}') as types"
          )
        )
        .count('t.id as count'),
      SenderSettingsService.get(user.id),
    ])

    const channelsByCampaign = await this.#channelNames(campaigns.map((c) => c.id))
    return inertia.render('app/sender/index', {
      campaigns: campaigns.map((c) =>
        CampaignService.toJson(c, { devices: channelsByCampaign[c.id] ?? [] })
      ),
      devices: devices.map((d) => ({
        id: d.id,
        name: d.name,
        type: d.type,
        status: d.status,
        phoneNumber: d.phoneNumber,
      })),
      contactGroups: contactGroups.map((g) => ({
        id: g.id as string,
        name: g.name as string,
        count: Number(g.count),
      })),
      templateGroups: templateGroups.map((g) => ({
        id: g.id as string,
        name: g.name as string,
        count: Number(g.count),
        types: (g.types as string[]) ?? [],
      })),
      defaults: {
        intervalMin: settings.intervalMin,
        intervalMax: settings.intervalMax,
        onlyActive: settings.onlyActive,
        resendWindowDays: settings.resendWindowDays,
        dailyLimit: settings.dailyLimit,
        hoursEnabled: settings.hoursEnabled,
        hoursStart: settings.hoursStart,
        hoursEnd: settings.hoursEnd,
        timezone: settings.timezone,
        nextStartAt: nextAllowedTime(settings)?.toISO() ?? null,
      },
    })
  }

  async audience({ request, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const { contactGroupIds } = await request.validateUsing(audienceValidator)
    const settings = await SenderSettingsService.get(user.id)
    const audience = await CampaignService.audience(user.id, contactGroupIds, settings)
    return { ...audience, nextStartAt: nextAllowedTime(settings)?.toISO() ?? null }
  }

  async store(ctx: HttpContext) {
    const { request, auth, response, i18n } = ctx
    const input = await request.validateUsing(runCampaignValidator)
    try {
      const campaign = await CampaignService.run(auth.getUserOrFail().id, input)
      await AuditService.log(ctx, 'campaign.started', {
        subject: { type: 'campaign', id: campaign.id, label: campaign.name },
        meta: { total: campaign.total, devices: input.channelIds.length },
      })
      const names = await this.#channelNames([campaign.id])
      return response.created({
        campaign: CampaignService.toJson(campaign, { devices: names[campaign.id] ?? [] }),
      })
    } catch (error) {
      if (error instanceof CampaignError) {
        const message = i18n.t(`messages.sender.errors.${error.code}`, error.params, error.code)
        return response.unprocessableEntity({
          code: error.code,
          message,
          ...(error.field ? { errors: [{ field: error.field, rule: error.code, message }] } : {}),
        })
      }
      throw error
    }
  }

  async pause(ctx: HttpContext) {
    return this.#control(ctx, 'paused', (c) => CampaignService.pause(c))
  }

  async resume(ctx: HttpContext) {
    return this.#control(ctx, 'resumed', (c) => CampaignService.resume(c))
  }

  async stop(ctx: HttpContext) {
    return this.#control(ctx, 'stopped', (c) => CampaignService.stop(c))
  }

  async destroy(ctx: HttpContext) {
    const campaign = await this.#find(ctx)
    if (!campaign.isFinished) await CampaignService.stop(campaign)
    await campaign.delete()
    await MessageSearch.removeCampaign(campaign.id)
    await AuditService.log(ctx, 'campaign.deleted', {
      subject: { type: 'campaign', id: campaign.id, label: campaign.name },
    })
    return ctx.response.noContent()
  }

  async recipients(ctx: HttpContext) {
    const campaign = await this.#find(ctx)
    const { status, q, page = 1 } = await recipientsValidator.validate(ctx.request.qs())
    const query = db
      .from('campaign_recipients as r')
      .leftJoin('channels as ch', 'ch.id', 'r.channel_id')
      .leftJoin('message_templates as t', 't.id', 'r.template_id')
      .where('r.campaign_id', campaign.id)
      .orderBy('r.id')
      .select(
        'r.id',
        'r.phone_e164 as phone',
        'r.name',
        'r.status',
        'r.attempt',
        'r.error',
        'r.message',
        'r.sent_at as sentAt',
        'r.delivered_at as deliveredAt',
        'r.read_at as readAt',
        'ch.name as device',
        't.name as template'
      )
    if (status) query.where('r.status', status)
    if (q) {
      const digits = q.replace(/\D/g, '')
      query.where((w) => {
        w.whereILike('r.name', `%${q}%`)
        if (digits) w.orWhere('r.phone_e164', 'like', `%${digits}%`)
      })
    }
    const paginator = await query.paginate(page, RECIPIENTS_PER_PAGE)
    const counts = await db
      .from('campaign_recipients')
      .where('campaign_id', campaign.id)
      .groupBy('status')
      .select('status')
      .count('* as total')
    return {
      campaign: CampaignService.toJson(campaign),
      data: paginator.all(),
      counts: Object.fromEntries(counts.map((c) => [c.status, Number(c.total)])),
      meta: {
        total: paginator.total,
        page: paginator.currentPage,
        lastPage: paginator.lastPage,
        perPage: paginator.perPage,
      },
    }
  }

  async #control(
    ctx: HttpContext,
    verb: string,
    action: (campaign: Campaign) => Promise<Campaign>
  ) {
    const campaign = await action(await this.#find(ctx))
    await AuditService.log(ctx, `campaign.${verb}`, {
      subject: { type: 'campaign', id: campaign.id, label: campaign.name },
    })
    const names = await this.#channelNames([campaign.id])
    return { campaign: CampaignService.toJson(campaign, { devices: names[campaign.id] ?? [] }) }
  }

  async #find({ auth, params }: HttpContext) {
    if (!UUID.test(String(params.id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return Campaign.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .firstOrFail()
  }

  async #channelNames(campaignIds: string[]) {
    if (!campaignIds.length) return {}
    const rows = await db
      .from('campaign_channels as cc')
      .join('channels as ch', 'ch.id', 'cc.channel_id')
      .whereIn('cc.campaign_id', campaignIds)
      .select('cc.campaign_id', 'ch.id', 'ch.name', 'ch.status', 'cc.sent_count')
    const map: Record<string, { id: string; name: string; status: string; sent: number }[]> = {}
    for (const r of rows) {
      ;(map[r.campaign_id] ??= []).push({
        id: r.id,
        name: r.name,
        status: r.status,
        sent: Number(r.sent_count),
      })
    }
    return map
  }
}
