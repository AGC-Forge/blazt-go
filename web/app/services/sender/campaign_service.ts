import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import logger from '@adonisjs/core/services/logger'
import Campaign from '#models/campaign'
import Channel from '#models/channel'
import MessageTemplate from '#models/message_template'
import centrifugo from '#services/realtime/centrifugo_service'
import CampaignSchedule from '#services/sender/campaign_schedule'
import MessageSender, { SendError, templateTypesFor } from '#services/sender/message_sender'
import SenderSettingsService, { type SenderSettings } from '#services/sender/sender_settings'
import AppSettingsService from '#services/admin/app_settings'
import QuotaService from '#services/admin/quota_service'

export class CampaignError extends Error {
  constructor(
    public code: string,
    public field?: string,
    public params: Record<string, string | number> = {}
  ) {
    super(code)
    this.name = 'CampaignError'
  }
}

export type CampaignTickJob = { campaignId: string }

export type RunInput = {
  name: string
  channelIds: string[]
  contactGroupIds: string[]
  templateGroupId: string
  intervalMin?: number
  intervalMax?: number
  maxRecipients?: number | null
}

const TICK_LOCK_MS = 5 * 60_000
const DEVICE_LOCK_MS = 2 * 60_000
const STUCK_SENDING_MINUTES = 10

const between = (min: number, max: number) => min + Math.random() * Math.max(0, max - min)

// --- time helpers ---------------------------------------------------------------

function minutesOf(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Null when sending is allowed now, else the time sending may resume. */
export function nextAllowedTime(settings: SenderSettings, now = DateTime.now()): DateTime | null {
  if (!settings.hoursEnabled) return null
  const local = now.setZone(settings.timezone)
  const start = minutesOf(settings.hoursStart)
  const end = minutesOf(settings.hoursEnd)
  if (start === end) return null
  const current = local.hour * 60 + local.minute
  const inside = start < end ? current >= start && current < end : current >= start || current < end
  if (inside) return null
  let next = local.startOf('day').plus({ minutes: start })
  if (next <= local) next = next.plus({ days: 1 })
  return next
}

export function dayKey(channelId: string, settings: SenderSettings, now = DateTime.now()) {
  return `sender:sent:${channelId}:${now.setZone(settings.timezone).toISODate()}`
}

/** Daily cap for a device, ramping up while the device is new (warm-up). */
export function dailyLimitFor(channel: Channel, settings: SenderSettings, now = DateTime.now()) {
  if (!settings.warmupDays) return settings.dailyLimit
  const since = channel.connectedAt ?? channel.createdAt
  const age = Math.max(0, Math.floor(now.diff(since, 'days').days))
  if (age >= settings.warmupDays) return settings.dailyLimit
  const step = (settings.dailyLimit - settings.warmupStart) / settings.warmupDays
  return Math.max(1, Math.floor(settings.warmupStart + step * age))
}

export default class CampaignService {
  // --- create -------------------------------------------------------------------

  /** Contacts the campaign would message, plus why others are left out. */
  static async audience(userId: string, groupIds: string[], settings: SenderSettings) {
    const [row] = await db
      .from('contacts as c')
      .where('c.user_id', userId)
      .whereExists((q) =>
        q
          .from('contact_group_members as m')
          .whereColumn('m.contact_id', 'c.id')
          .whereIn(
            'm.group_id',
            groupIds.length ? groupIds : ['00000000-0000-0000-0000-000000000000']
          )
      )
      .select(
        db.raw('count(*)::int as in_groups'),
        db.raw('count(*) filter (where c.opted_out)::int as opted_out'),
        db.raw(
          "count(*) filter (where not c.opted_out and c.wa_status <> 'active')::int as not_active"
        ),
        db.raw(
          `count(*) filter (where not c.opted_out and exists (
             select 1 from campaign_recipients r
             where r.user_id = c.user_id and r.phone_e164 = c.phone_e164
               and r.sent_at > now() - make_interval(days => ?)
           ))::int as recent`,
          [settings.resendWindowDays]
        )
      )
    const sendable = await this.#audienceQuery(userId, groupIds, settings).count('* as total')
    return {
      inGroups: row.in_groups as number,
      optedOut: row.opted_out as number,
      notActive: settings.onlyActive ? (row.not_active as number) : 0,
      recent: settings.resendWindowDays ? (row.recent as number) : 0,
      sendable: Number(sendable[0].total),
    }
  }

  static #audienceQuery(
    userId: string,
    groupIds: string[],
    settings: SenderSettings,
    client: any = db
  ) {
    const query = client
      .from('contacts as c')
      .where('c.user_id', userId)
      .where('c.opted_out', false)
      .whereExists((q: any) =>
        q
          .from('contact_group_members as m')
          .whereColumn('m.contact_id', 'c.id')
          .whereIn('m.group_id', groupIds)
      )
    if (settings.onlyActive) query.where('c.wa_status', 'active')
    if (settings.resendWindowDays) {
      query.whereNotExists((q: any) =>
        q
          .from('campaign_recipients as r')
          .whereColumn('r.user_id', 'c.user_id')
          .whereColumn('r.phone_e164', 'c.phone_e164')
          .whereRaw('r.sent_at > now() - make_interval(days => ?)', [settings.resendWindowDays])
      )
    }
    return query
  }

  static async run(userId: string, input: RunInput) {
    const base = await SenderSettingsService.get(userId)
    const settings: SenderSettings = { ...base }
    if (input.intervalMin) settings.intervalMin = input.intervalMin
    if (input.intervalMax) settings.intervalMax = input.intervalMax
    if (settings.intervalMax < settings.intervalMin) settings.intervalMax = settings.intervalMin

    // Admin floor for the pause between messages.
    const { minIntervalSeconds } = await AppSettingsService.get()
    if (settings.intervalMin < minIntervalSeconds) {
      throw new CampaignError('interval_too_low', 'intervalMin', { min: minIntervalSeconds })
    }

    const limits = await QuotaService.limitsFor(userId)
    if (!limits.unlimited && limits.activeCampaigns) {
      const { activeCampaigns } = await QuotaService.usage(userId)
      if (activeCampaigns >= limits.activeCampaigns) {
        throw new CampaignError('quota_active_campaigns', undefined, {
          limit: limits.activeCampaigns,
        })
      }
    }

    const channels = await Channel.query()
      .where('user_id', userId)
      .whereIn('id', input.channelIds)
      .whereNull('deleted_at')
    if (!channels.length) throw new CampaignError('devices_required', 'channelIds')

    const ownGroups = await db
      .from('contact_groups')
      .where('user_id', userId)
      .whereIn('id', input.contactGroupIds)
      .select('id')
    const groupIds = ownGroups.map((g) => g.id as string)
    if (!groupIds.length) throw new CampaignError('groups_required', 'contactGroupIds')

    const templateGroup = await db
      .from('template_groups')
      .where('user_id', userId)
      .where('id', input.templateGroupId)
      .first()
    if (!templateGroup) throw new CampaignError('template_group_required', 'templateGroupId')

    // Every chosen device must have at least one template it can send.
    const typeRows = await db
      .from('message_templates')
      .where('group_id', templateGroup.id)
      .select('type')
      .distinct()
    const types = new Set(typeRows.map((r) => r.type as string))
    for (const channel of channels) {
      if (!templateTypesFor(channel).some((t) => types.has(t))) {
        throw new CampaignError(
          channel.isMeta ? 'no_waba_templates' : 'no_waha_templates',
          'templateGroupId'
        )
      }
    }

    const campaign = await db.transaction(async (trx) => {
      const record = new Campaign()
      record.useTransaction(trx)
      record.fill({
        userId,
        name: input.name.trim(),
        status: 'running',
        templateGroupId: templateGroup.id,
        settings,
        startedAt: DateTime.now(),
      })
      await record.save()
      await trx
        .table('campaign_channels')
        .multiInsert(channels.map((c) => ({ campaign_id: record.id, channel_id: c.id })))
      await trx
        .table('campaign_contact_groups')
        .multiInsert(groupIds.map((g) => ({ campaign_id: record.id, group_id: g })))

      const audience = this.#audienceQuery(userId, groupIds, settings, trx)
        .orderBy('c.created_at')
        .select(
          db.raw('?::uuid', [record.id]),
          db.raw('?::uuid', [userId]),
          'c.id',
          'c.phone_e164',
          'c.name'
        )
      if (input.maxRecipients) audience.limit(input.maxRecipients)
      const { sql, bindings } = audience.toSQL()
      await trx.rawQuery(
        `insert into campaign_recipients (campaign_id, user_id, contact_id, phone_e164, name) ${sql}
         on conflict (campaign_id, phone_e164) do nothing`,
        bindings as any[]
      )
      const [row] = await trx
        .from('campaign_recipients')
        .where('campaign_id', record.id)
        .count('* as total')
      record.total = Number(row.total)
      if (!record.total) throw new CampaignError('no_recipients', 'contactGroupIds')
      record.nextSendAt = DateTime.now()
      await record.save()
      return record
    })
    await campaign.refresh()
    await CampaignSchedule.schedule(campaign.id)
    await this.publish(campaign)
    return campaign
  }

  // --- controls -----------------------------------------------------------------

  static async pause(campaign: Campaign, reason: string | null = 'manual') {
    if (campaign.status !== 'running') return campaign
    await CampaignSchedule.unschedule(campaign.id)
    campaign.merge({ status: 'paused', pauseReason: reason, nextSendAt: null })
    await campaign.save()
    await this.publish(campaign)
    return campaign
  }

  static async resume(campaign: Campaign) {
    if (campaign.status !== 'paused') return campaign
    campaign.merge({
      status: 'running',
      pauseReason: null,
      consecutiveFailures: 0,
      nextSendAt: DateTime.now(),
    })
    await campaign.save()
    await CampaignSchedule.schedule(campaign.id)
    await this.publish(campaign)
    return campaign
  }

  static async stop(campaign: Campaign) {
    if (campaign.isFinished) return campaign
    await CampaignSchedule.unschedule(campaign.id)
    const skipped = await db
      .from('campaign_recipients')
      .where('campaign_id', campaign.id)
      .where('status', 'pending')
      .update({ status: 'skipped', error: 'stopped' })
    campaign.merge({
      status: 'stopped',
      pauseReason: null,
      nextSendAt: null,
      finishedAt: DateTime.now(),
      skippedCount:
        campaign.skippedCount + Number(Array.isArray(skipped) ? skipped.length : skipped),
    })
    await campaign.save()
    await this.publish(campaign)
    return campaign
  }

  // --- worker -------------------------------------------------------------------

  /** One tick: at most one message for this campaign, then schedules the next. */
  static async tick({ campaignId }: CampaignTickJob) {
    const tickLock = `sender:tick:${campaignId}`
    if (!(await redis.set(tickLock, '1', 'PX', TICK_LOCK_MS, 'NX'))) return
    try {
      const campaign = await Campaign.find(campaignId)
      if (!campaign || campaign.status !== 'running') return
      const delayMs = await this.#tick(campaign)
      await campaign.refresh()
      if (campaign.status === 'running' && delayMs !== null) {
        await this.#reschedule(campaign, delayMs)
      }
    } finally {
      await redis.del(tickLock)
    }
  }

  /** Returns ms until the next tick, or null when the campaign stopped/finished. */
  static async #tick(campaign: Campaign): Promise<number | null> {
    const settings = campaign.settings

    // Outside sending hours: wait for the window to open.
    const opensAt = nextAllowedTime(settings)
    if (opensAt) {
      await this.#note(campaign, 'outside_hours')
      return Math.max(1000, opensAt.toMillis() - Date.now())
    }

    if (!(await this.#hasWork(campaign))) {
      await this.#finish(campaign)
      return null
    }

    const templates = await MessageTemplate.query()
      .where('group_id', campaign.templateGroupId ?? '')
      .orderBy('created_at')
    if (!templates.length) {
      await this.pause(campaign, 'no_templates')
      return null
    }

    // Per-user daily quota (admin setting), across all devices and campaigns.
    const limits = await QuotaService.limitsFor(campaign.userId)
    if (!limits.unlimited && limits.messagesPerDay) {
      const sentByUser = Number(
        (await redis.get(QuotaService.dayKey(campaign.userId, settings.timezone))) ?? 0
      )
      if (sentByUser >= limits.messagesPerDay) {
        await this.#note(campaign, 'user_daily_quota')
        const tomorrow = DateTime.now().setZone(settings.timezone).plus({ days: 1 }).startOf('day')
        return Math.max(60_000, tomorrow.toMillis() - Date.now())
      }
    }

    // --- device ---
    const channels = await campaign
      .related('channels')
      .query()
      .whereNull('channels.deleted_at')
      .orderBy('campaign_channels.last_used_at', 'asc')
    const online = channels.filter((c) => c.isConnected)
    if (!online.length) {
      if (settings.autoPauseOffline) {
        await this.pause(campaign, 'device_offline')
        return null
      }
      await this.#note(campaign, 'device_offline')
      return 60_000
    }

    const usable: { channel: Channel; templates: MessageTemplate[]; sentToday: number }[] = []
    for (const channel of online) {
      const types = templateTypesFor(channel)
      const fit = templates.filter((t) => types.includes(t.type))
      if (!fit.length) continue
      const sentToday = Number((await redis.get(dayKey(channel.id, settings))) ?? 0)
      if (sentToday >= dailyLimitFor(channel, settings)) continue
      usable.push({ channel, templates: fit, sentToday })
    }
    if (!usable.length) {
      await this.#note(campaign, 'daily_limit')
      const tomorrow = DateTime.now().setZone(settings.timezone).plus({ days: 1 }).startOf('day')
      return Math.max(60_000, tomorrow.toMillis() - Date.now())
    }

    if (settings.deviceRotation === 'random') usable.sort(() => Math.random() - 0.5)
    if (settings.deviceRotation === 'least_used') usable.sort((a, b) => a.sentToday - b.sentToday)
    // round_robin: already ordered by last use in this campaign.

    let picked: (typeof usable)[number] | null = null
    for (const option of usable) {
      const ok = await redis.set(
        `sender:device:${option.channel.id}`,
        campaign.id,
        'PX',
        DEVICE_LOCK_MS,
        'NX'
      )
      if (ok) {
        picked = option
        break
      }
    }
    if (!picked) return 2000 // every device is busy with another campaign

    try {
      return await this.#sendOne(campaign, picked.channel, picked.templates)
    } finally {
      await redis.del(`sender:device:${picked.channel.id}`)
    }
  }

  static async #sendOne(campaign: Campaign, channel: Channel, templates: MessageTemplate[]) {
    const settings = campaign.settings
    const recipient = await db.transaction(async (trx) => {
      const row = await trx
        .from('campaign_recipients')
        .where('campaign_id', campaign.id)
        .where('status', 'pending')
        .where((q) => q.whereNull('next_attempt_at').orWhere('next_attempt_at', '<=', new Date()))
        .orderBy('id')
        .forUpdate()
        .skipLocked()
        .first()
      if (!row) return null
      await trx
        .from('campaign_recipients')
        .where('id', row.id)
        .update({ status: 'sending', channel_id: channel.id, next_attempt_at: new Date() })
      return row
    })
    if (!recipient) {
      // Only retries waiting for their time are left.
      const next = await db
        .from('campaign_recipients')
        .where('campaign_id', campaign.id)
        .where('status', 'pending')
        .min('next_attempt_at as at')
        .first()
      return next?.at ? Math.max(1000, new Date(next.at).getTime() - Date.now()) : 1000
    }

    // Opted out after the campaign started.
    const contact = recipient.contact_id
      ? await db.from('contacts').where('id', recipient.contact_id).select('opted_out').first()
      : null
    if (contact?.opted_out) {
      await db
        .from('campaign_recipients')
        .where('id', recipient.id)
        .update({ status: 'skipped', error: 'opted_out' })
      await this.#bump(campaign, { skipped_count: 1 })
      return 500
    }

    const processed = campaign.sentCount + campaign.failedCount
    const template =
      settings.templateRotation === 'sequential'
        ? templates[processed % templates.length]
        : templates[Math.floor(Math.random() * templates.length)]

    try {
      const result = await MessageSender.send(
        channel,
        template,
        { phone: recipient.phone_e164, name: recipient.name },
        settings
      )
      const now = new Date()
      await db
        .from('campaign_recipients')
        .where('id', recipient.id)
        .update({
          status: 'sent',
          attempt: recipient.attempt + 1,
          template_id: template.id,
          message: result.message,
          provider_message_id: result.messageId,
          error: null,
          sent_at: now,
        })
      await db
        .from('campaign_channels')
        .where({ campaign_id: campaign.id, channel_id: channel.id })
        .update({ sent_count: db.raw('sent_count + 1'), last_used_at: now })
      const key = dayKey(channel.id, settings)
      const userKey = QuotaService.dayKey(campaign.userId, settings.timezone)
      await redis
        .multi()
        .incr(key)
        .expire(key, 2 * 86_400)
        .incr(userKey)
        .expire(userKey, 2 * 86_400)
        .exec()
      await this.#bump(campaign, { sent_count: 1 }, { consecutive_failures: 0, pause_reason: null })
      await campaign.refresh()

      let delay = between(settings.intervalMin, settings.intervalMax) * 1000
      if (settings.restEvery > 0 && campaign.sentCount % settings.restEvery === 0) {
        delay += between(settings.restMinMinutes, settings.restMaxMinutes) * 60_000
        await this.#note(campaign, 'resting')
      }
      return Math.round(delay)
    } catch (error) {
      const failure = error instanceof SendError ? error : new SendError('send_failed')
      if (!(error instanceof SendError)) logger.error({ err: error }, 'campaign send crashed')

      if (failure.kind === 'device') {
        // Not the recipient's fault: put it back and let the device sync catch up.
        await db.from('campaign_recipients').where('id', recipient.id).update({
          status: 'pending',
          channel_id: null,
          next_attempt_at: null,
          error: failure.code,
        })
        await db
          .from('channels')
          .where('id', channel.id)
          .update({ status: 'disconnected', updated_at: new Date() })
      } else {
        const attempt = recipient.attempt + 1
        const retry = failure.kind === 'transient' && attempt <= settings.retries
        await db
          .from('campaign_recipients')
          .where('id', recipient.id)
          .update({
            status: retry ? 'pending' : 'failed',
            attempt,
            template_id: template.id,
            error: failure.code,
            next_attempt_at: retry
              ? new Date(Date.now() + settings.retryDelaySeconds * 1000)
              : new Date(),
          })
        if (!retry) await this.#bump(campaign, { failed_count: 1 })
      }
      await this.#bump(campaign, { consecutive_failures: 1 })
      await campaign.refresh()
      if (
        settings.autoPauseFailures > 0 &&
        campaign.consecutiveFailures >= settings.autoPauseFailures
      ) {
        await this.pause(campaign, 'too_many_failures')
        return null
      }
      return Math.round(between(settings.intervalMin, settings.intervalMax) * 1000)
    }
  }

  static async #hasWork(campaign: Campaign) {
    const row = await db
      .from('campaign_recipients')
      .where('campaign_id', campaign.id)
      .whereIn('status', ['pending', 'sending'])
      .select('id')
      .first()
    return Boolean(row)
  }

  static async #finish(campaign: Campaign) {
    const updated = await db
      .from('campaigns')
      .where('id', campaign.id)
      .where('status', 'running')
      .update({
        status: 'completed',
        finished_at: new Date(),
        next_send_at: null,
        pause_reason: null,
        updated_at: new Date(),
      })
    await campaign.refresh()
    if (Number(Array.isArray(updated) ? updated.length : updated)) await this.publish(campaign)
  }

  /** Atomic counter updates (the web process may change status meanwhile). */
  static async #bump(
    campaign: Campaign,
    inc: Record<string, number>,
    set: Record<string, unknown> = {}
  ) {
    const changes: Record<string, unknown> = { ...set, updated_at: new Date() }
    for (const [column, by] of Object.entries(inc)) changes[column] = db.raw(`${column} + ?`, [by])
    await db.from('campaigns').where('id', campaign.id).update(changes)
  }

  static async #note(campaign: Campaign, reason: string) {
    if (campaign.pauseReason === reason) return
    await db
      .from('campaigns')
      .where('id', campaign.id)
      .where('status', 'running')
      .update({ pause_reason: reason, updated_at: new Date() })
    campaign.pauseReason = reason
  }

  static async #reschedule(campaign: Campaign, delayMs: number) {
    const at = DateTime.now().plus({ milliseconds: delayMs })
    await db.from('campaigns').where('id', campaign.id).update({ next_send_at: at.toJSDate() })
    campaign.nextSendAt = at
    await CampaignSchedule.schedule(campaign.id, at.toMillis())
    await this.publish(campaign)
  }

  // --- scheduler helpers --------------------------------------------------------

  /**
   * Safety net, run every minute:
   * - running campaigns that lost their schedule entry (tick dead-lettered) get it back;
   * - recipients stuck in "sending" (worker died mid-send) are marked failed, never resent;
   * - campaigns paused because devices went offline resume once one is back.
   */
  static async maintain() {
    const lost = await db
      .from('campaigns')
      .where('status', 'running')
      .where((q) =>
        q
          .whereNull('next_send_at')
          .orWhere('next_send_at', '<', DateTime.now().minus({ minutes: 5 }).toJSDate())
      )
      .select('id')
    for (const { id } of lost) {
      if ((await redis.zscore('campaign:schedule', id)) === null)
        await CampaignSchedule.schedule(id)
    }

    const stuck = await db
      .from('campaign_recipients')
      .where('status', 'sending')
      .where(
        'next_attempt_at',
        '<',
        DateTime.now().minus({ minutes: STUCK_SENDING_MINUTES }).toJSDate()
      )
      .update({ status: 'failed', error: 'unknown_result' })
      .returning('campaign_id')
    for (const row of stuck as { campaign_id: string }[]) {
      await db
        .from('campaigns')
        .where('id', row.campaign_id)
        .update({ failed_count: db.raw('failed_count + 1') })
    }

    const paused = await Campaign.query()
      .where('status', 'paused')
      .where('pause_reason', 'device_offline')
    for (const campaign of paused) {
      if (!campaign.settings.autoResumeOnline) continue
      const online = await campaign
        .related('channels')
        .query()
        .whereNull('channels.deleted_at')
        .where('channels.status', 'connected')
        .first()
      if (online) await this.resume(campaign)
    }
  }

  // --- webhooks -----------------------------------------------------------------

  /** Delivery/read receipts. Status only moves forward. */
  static async applyReceipt(
    messageId: string,
    status: 'delivered' | 'read' | 'failed',
    error?: string
  ) {
    const recipient = await db
      .from('campaign_recipients')
      .where('provider_message_id', messageId)
      .whereIn('status', ['sent', 'delivered'])
      .first()
    if (!recipient) return
    const now = new Date()
    if (status === 'failed') {
      await db
        .from('campaign_recipients')
        .where('id', recipient.id)
        .update({ status: 'failed', error: error ?? 'not_delivered' })
      await db
        .from('campaigns')
        .where('id', recipient.campaign_id)
        .update({
          failed_count: db.raw('failed_count + 1'),
          sent_count: db.raw('greatest(sent_count - 1, 0)'),
        })
    } else if (status === 'delivered' && recipient.status === 'sent') {
      await db
        .from('campaign_recipients')
        .where('id', recipient.id)
        .update({ status: 'delivered', delivered_at: now })
      await db
        .from('campaigns')
        .where('id', recipient.campaign_id)
        .update({ delivered_count: db.raw('delivered_count + 1') })
    } else if (status === 'read') {
      const wasSent = recipient.status === 'sent'
      await db
        .from('campaign_recipients')
        .where('id', recipient.id)
        .update({ status: 'read', read_at: now, delivered_at: recipient.delivered_at ?? now })
      await db
        .from('campaigns')
        .where('id', recipient.campaign_id)
        .update({
          read_count: db.raw('read_count + 1'),
          ...(wasSent ? { delivered_count: db.raw('delivered_count + 1') } : {}),
        })
    } else {
      return
    }
    const campaign = await Campaign.find(recipient.campaign_id)
    if (campaign) await this.publish(campaign)
  }

  /** A contact replied with a stop keyword: never message them again. */
  static async optOut(userId: string, phoneE164: string, text: string) {
    const settings = await SenderSettingsService.get(userId)
    if (!settings.optOutEnabled) return false
    const word = text.trim().toUpperCase()
    if (!settings.stopKeywords.includes(word)) return false
    const updated = await db
      .from('contacts')
      .where('user_id', userId)
      .where('phone_e164', phoneE164)
      .where('opted_out', false)
      .update({ opted_out: true, opted_out_at: new Date(), updated_at: new Date() })
    return Number(Array.isArray(updated) ? updated.length : updated) > 0
  }

  // --- output -------------------------------------------------------------------

  static toJson(campaign: Campaign, extra: Record<string, unknown> = {}) {
    return {
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      templateGroupId: campaign.templateGroupId,
      total: campaign.total,
      sentCount: campaign.sentCount,
      failedCount: campaign.failedCount,
      skippedCount: campaign.skippedCount,
      deliveredCount: campaign.deliveredCount,
      readCount: campaign.readCount,
      pauseReason: campaign.pauseReason,
      intervalMin: campaign.settings?.intervalMin ?? null,
      intervalMax: campaign.settings?.intervalMax ?? null,
      nextSendAt: campaign.nextSendAt?.toISO() ?? null,
      startedAt: campaign.startedAt?.toISO() ?? null,
      finishedAt: campaign.finishedAt?.toISO() ?? null,
      createdAt: campaign.createdAt?.toISO() ?? null,
      ...extra,
    }
  }

  static async publish(campaign: Campaign) {
    await centrifugo
      .publish(centrifugo.userChannel(campaign.userId), {
        type: 'campaign.updated',
        campaign: this.toJson(campaign),
      })
      .catch(() => {})
  }
}
