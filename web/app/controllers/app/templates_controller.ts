import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as lucidErrors } from '@adonisjs/lucid'
import Channel from '#models/channel'
import MediaFile from '#models/media_file'
import MessageTemplate from '#models/message_template'
import TemplateGroup from '#models/template_group'
import MediaService, { MEDIA_RULES, MediaError } from '#services/templates/media_service'
import TemplateService, { TemplateError } from '#services/templates/template_service'
import AuditService from '#services/admin/audit_service'
import {
  syncWabaValidator,
  templateGroupValidator,
  templateValidator,
  uploadValidator,
} from '#validators/template'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default class TemplatesController {
  async index({ inertia, auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const groups = await db
      .from('template_groups as g')
      .leftJoin('message_templates as t', 't.group_id', 'g.id')
      .where('g.user_id', user.id)
      .groupBy('g.id')
      .orderBy('g.name')
      .select('g.id', 'g.name', 'g.description')
      .count('t.id as count')

    const requested = String(request.input('group') ?? '')
    const groupId = groups.find((g) => g.id === requested)?.id ?? groups[0]?.id ?? null

    const templates = groupId
      ? await MessageTemplate.query()
          .where('user_id', user.id)
          .where('group_id', groupId)
          .preload('mediaFile')
          .orderBy('created_at', 'asc')
      : []

    const [devices, waba] = await Promise.all([
      Channel.query()
        .where('user_id', user.id)
        .where('type', 'whatsapp_meta')
        .whereNull('deleted_at')
        .orderBy('name'),
      TemplateService.wabaTemplates(user.id),
    ])

    return inertia.render('app/tools/templates/index', {
      groups: groups.map((g) => ({
        id: g.id as string,
        name: g.name as string,
        description: g.description as string | null,
        count: Number(g.count),
      })),
      groupId,
      templates: await Promise.all(templates.map((t) => TemplateService.toJson(t))),
      metaDevices: devices.map((d) => ({ id: d.id, name: d.name, status: d.status })),
      wabaTemplates: waba.map((w) => TemplateService.wabaJson(w)),
      mediaRules: Object.entries(MEDIA_RULES).map(([mime, rule]) => ({
        mime,
        kind: rule.kind,
        maxBytes: rule.maxBytes,
      })),
    })
  }

  // --- groups -------------------------------------------------------------------

  async storeGroup({ request, auth, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const input = await request.validateUsing(templateGroupValidator)
    if (await this.#groupNameTaken(user.id, input.name)) return this.#nameTaken(response, i18n)
    const group = await TemplateGroup.create({
      userId: user.id,
      name: input.name,
      description: input.description ?? null,
    })
    return response.created({ group: this.#groupJson(group) })
  }

  async updateGroup(ctx: HttpContext) {
    const group = await this.#group(ctx)
    const input = await ctx.request.validateUsing(templateGroupValidator)
    if (await this.#groupNameTaken(group.userId, input.name, group.id)) {
      return this.#nameTaken(ctx.response, ctx.i18n)
    }
    group.merge({ name: input.name, description: input.description ?? null })
    await group.save()
    return { group: this.#groupJson(group) }
  }

  async destroyGroup(ctx: HttpContext) {
    const group = await this.#group(ctx)
    await TemplateService.removeGroup(group)
    await AuditService.log(ctx, 'template_group.deleted', {
      subject: { type: 'template_group', id: group.id, label: group.name },
    })
    return ctx.response.noContent()
  }

  // --- templates ----------------------------------------------------------------

  async store({ request, auth, response, i18n }: HttpContext) {
    const input = await request.validateUsing(templateValidator)
    try {
      const template = await TemplateService.create(auth.getUserOrFail().id, input)
      return response.created({ template: await TemplateService.toJson(template) })
    } catch (error) {
      return this.#error(error, response, i18n)
    }
  }

  async update(ctx: HttpContext) {
    const template = await this.#template(ctx)
    const input = await ctx.request.validateUsing(templateValidator)
    try {
      await TemplateService.update(template, input)
      await template.load('mediaFile')
      return { template: await TemplateService.toJson(template) }
    } catch (error) {
      return this.#error(error, ctx.response, ctx.i18n)
    }
  }

  async duplicate(ctx: HttpContext) {
    const copy = await TemplateService.duplicate(await this.#template(ctx))
    return ctx.response.created({ template: await TemplateService.toJson(copy) })
  }

  async destroy(ctx: HttpContext) {
    const template = await this.#template(ctx)
    await TemplateService.remove(template)
    await AuditService.log(ctx, 'template.deleted', {
      subject: { type: 'template', id: template.id, label: template.name },
      meta: { type: template.type },
    })
    return ctx.response.noContent()
  }

  // --- media --------------------------------------------------------------------

  async createUpload({ request, auth, response, i18n }: HttpContext) {
    const input = await request.validateUsing(uploadValidator)
    try {
      const { media, uploadUrl } = await MediaService.createUpload(auth.getUserOrFail().id, input)
      return response.created({ id: media.id, uploadUrl })
    } catch (error) {
      return this.#error(error, response, i18n)
    }
  }

  async completeUpload(ctx: HttpContext) {
    const { auth, params, response, i18n } = ctx
    if (!UUID.test(String(params.id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    const media = await MediaFile.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .firstOrFail()
    try {
      await MediaService.completeUpload(media)
      return { media: await MediaService.toJson(media) }
    } catch (error) {
      return this.#error(error, response, i18n)
    }
  }

  // --- WABA ---------------------------------------------------------------------

  async syncWaba({ request, auth, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const { channelId } = await request.validateUsing(syncWabaValidator)
    try {
      const count = await TemplateService.syncWaba(user.id, channelId)
      const waba = await TemplateService.wabaTemplates(user.id)
      return { count, wabaTemplates: waba.map((w) => TemplateService.wabaJson(w)) }
    } catch (error) {
      return this.#error(error, response, i18n)
    }
  }

  // --- helpers ------------------------------------------------------------------

  async #group({ auth, params }: HttpContext) {
    if (!UUID.test(String(params.id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return TemplateGroup.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .firstOrFail()
  }

  async #template({ auth, params }: HttpContext) {
    if (!UUID.test(String(params.id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return MessageTemplate.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .preload('mediaFile')
      .firstOrFail()
  }

  async #groupNameTaken(userId: string, name: string, exceptId?: string) {
    const query = db
      .from('template_groups')
      .where('user_id', userId)
      .whereRaw('lower(name) = lower(?)', [name])
    if (exceptId) query.whereNot('id', exceptId)
    return Boolean(await query.first())
  }

  #nameTaken(response: HttpContext['response'], i18n: HttpContext['i18n']) {
    return response.unprocessableEntity({
      errors: [
        {
          field: 'name',
          rule: 'unique',
          message: i18n.t('messages.templates.errors.group_exists'),
        },
      ],
    })
  }

  #groupJson(group: TemplateGroup) {
    return { id: group.id, name: group.name, description: group.description, count: 0 }
  }

  #error(error: unknown, response: HttpContext['response'], i18n: HttpContext['i18n']) {
    if (error instanceof TemplateError || error instanceof MediaError) {
      const message = i18n.t(`messages.templates.errors.${error.code}`, {}, error.code)
      const field = error instanceof TemplateError ? error.field : undefined
      return response.unprocessableEntity({
        code: error.code,
        message,
        ...(field ? { errors: [{ field, rule: error.code, message }] } : {}),
      })
    }
    throw error
  }
}
