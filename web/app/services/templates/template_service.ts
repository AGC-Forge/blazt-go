import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Channel from '#models/channel'
import MessageTemplate, {
  type PollContent,
  type TemplateType,
  type WabaParams,
} from '#models/message_template'
import TemplateGroup from '#models/template_group'
import WabaTemplate, { type WabaComponent } from '#models/waba_template'
import metaClient, { MetaApiError } from '#services/meta/meta_client'
import MediaService, { MediaError } from '#services/templates/media_service'
import { lintMessage } from '#services/templates/message_render'

export class TemplateError extends Error {
  constructor(
    public code: string,
    public field?: string
  ) {
    super(code)
    this.name = 'TemplateError'
  }
}

export type TemplateInput = {
  groupId: string
  name: string
  type: TemplateType
  body?: string | null
  mediaFileId?: string | null
  poll?: { question: string; options: string[]; multiple?: boolean } | null
  wabaTemplateId?: string | null
  wabaParams?: Partial<WabaParams> | null
}

/** Body / caption limits WhatsApp enforces. */
const TEXT_MAX = 4096
const CAPTION_MAX = 1024

/** Counts {{1}}, {{2}}… in a WABA component text. */
export function placeholderCount(text: string | undefined) {
  const found = [...(text ?? '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]))
  return found.length ? Math.max(...found) : 0
}

export default class TemplateService {
  static async ownGroup(userId: string, groupId: string) {
    const group = await TemplateGroup.query().where('user_id', userId).where('id', groupId).first()
    if (!group) throw new TemplateError('group_not_found', 'groupId')
    return group
  }

  /** Validates the input for its type and returns the columns to store. */
  static async #content(userId: string, input: TemplateInput) {
    const body = input.body?.trim() || null
    const base = {
      body: null as string | null,
      mediaFileId: null as string | null,
      poll: null as PollContent | null,
      wabaTemplateId: null as string | null,
      wabaParams: null as WabaParams | null,
    }
    const checkText = (text: string | null, max: number) => {
      if (!text) return
      if (text.length > max) throw new TemplateError('body_too_long', 'body')
      if (lintMessage(text).length) throw new TemplateError('body_invalid', 'body')
    }

    switch (input.type) {
      case 'text':
        if (!body) throw new TemplateError('body_required', 'body')
        checkText(body, TEXT_MAX)
        return { ...base, body }
      case 'media': {
        const media = await MediaService.findReady(userId, input.mediaFileId).catch((e) => {
          throw e instanceof MediaError ? new TemplateError('media_required', 'mediaFileId') : e
        })
        if (!media) throw new TemplateError('media_required', 'mediaFileId')
        checkText(body, CAPTION_MAX)
        return { ...base, body, mediaFileId: media.id }
      }
      case 'poll': {
        const poll = input.poll
        const options = (poll?.options ?? []).map((o) => o.trim()).filter(Boolean)
        if (!poll?.question?.trim()) throw new TemplateError('poll_question_required', 'poll')
        if (options.length < 2 || options.length > 12)
          throw new TemplateError('poll_options', 'poll')
        if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
          throw new TemplateError('poll_duplicate_options', 'poll')
        }
        return {
          ...base,
          poll: { question: poll.question.trim(), options, multiple: Boolean(poll.multiple) },
        }
      }
      case 'waba': {
        const waba = input.wabaTemplateId ? await WabaTemplate.find(input.wabaTemplateId) : null
        const owned = waba ? await this.#ownsWaba(userId, waba) : false
        if (!waba || !owned) throw new TemplateError('waba_required', 'wabaTemplateId')
        const header = waba.components.find((c) => c.type === 'HEADER')
        const bodyComponent = waba.components.find((c) => c.type === 'BODY')
        const params: WabaParams = {
          header: this.#params(input.wabaParams?.header, placeholderCount(header?.text)),
          body: this.#params(input.wabaParams?.body, placeholderCount(bodyComponent?.text)),
        }
        return { ...base, wabaTemplateId: waba.id, wabaParams: params }
      }
    }
  }

  static #params(values: string[] | undefined, count: number) {
    const list = Array.from({ length: count }, (_, i) => (values?.[i] ?? '').trim())
    if (list.some((v) => !v)) throw new TemplateError('waba_params_required', 'wabaParams')
    return list
  }

  static async #ownsWaba(userId: string, waba: WabaTemplate) {
    const channel = await Channel.query()
      .where('id', waba.channelId)
      .where('user_id', userId)
      .whereNull('deleted_at')
      .first()
    return Boolean(channel)
  }

  static async create(userId: string, input: TemplateInput) {
    await this.ownGroup(userId, input.groupId)
    const content = await this.#content(userId, input)
    return MessageTemplate.create({
      userId,
      groupId: input.groupId,
      name: input.name.trim(),
      type: input.type,
      ...content,
    })
  }

  static async update(template: MessageTemplate, input: TemplateInput) {
    await this.ownGroup(template.userId, input.groupId)
    const content = await this.#content(template.userId, input)
    const oldMedia = template.mediaFileId
    template.merge({
      groupId: input.groupId,
      name: input.name.trim(),
      type: input.type,
      ...content,
    })
    await template.save()
    // Replaced or dropped media goes once the row no longer points at it.
    if (oldMedia && oldMedia !== template.mediaFileId) await MediaService.release([oldMedia])
    return template
  }

  static async remove(template: MessageTemplate) {
    const media = template.mediaFileId
    await template.delete()
    if (media) await MediaService.release([media])
  }

  /** Deletes a group and its templates, then releases their media. */
  static async removeGroup(group: TemplateGroup) {
    const media = await db
      .from('message_templates')
      .where('group_id', group.id)
      .whereNotNull('media_file_id')
      .select('media_file_id')
    await group.delete() // templates cascade
    await MediaService.release(media.map((m) => m.media_file_id))
  }

  static async duplicate(template: MessageTemplate) {
    const copy = await MessageTemplate.create({
      userId: template.userId,
      groupId: template.groupId,
      name: `${template.name} (copy)`.slice(0, 100),
      type: template.type,
      body: template.body,
      mediaFileId: template.mediaFileId,
      poll: template.poll,
      wabaTemplateId: template.wabaTemplateId,
      wabaParams: template.wabaParams,
    })
    return copy
  }

  // --- WABA -----------------------------------------------------------------

  /** Pulls the device's templates from Meta and mirrors them locally. */
  static async syncWaba(userId: string, channelId: string) {
    const channel = await Channel.query()
      .where('id', channelId)
      .where('user_id', userId)
      .whereNull('deleted_at')
      .first()
    if (!channel || !channel.isMeta) throw new TemplateError('waba_device_required')
    const token = channel.getCredential('accessToken')
    const wabaId = (channel.settings as any)?.wabaId as string | undefined
    if (!token || !wabaId) throw new TemplateError('waba_device_required')

    let remote
    try {
      remote = await metaClient.listTemplates(token, wabaId)
    } catch (error) {
      if (error instanceof MetaApiError) throw new TemplateError('waba_sync_failed')
      throw error
    }

    const now = DateTime.now()
    const seen: string[] = []
    await db.transaction(async (trx) => {
      for (const t of remote) {
        seen.push(t.id)
        const existing = await WabaTemplate.query({ client: trx })
          .where('channel_id', channel.id)
          .where('meta_id', t.id)
          .first()
        const values = {
          name: t.name,
          language: t.language,
          category: t.category ?? null,
          status: t.status,
          components: (t.components ?? []) as WabaComponent[],
          syncedAt: now,
        }
        if (existing) {
          existing.useTransaction(trx)
          existing.merge(values)
          await existing.save()
        } else {
          await WabaTemplate.create(
            { channelId: channel.id, metaId: t.id, ...values },
            { client: trx }
          )
        }
      }
      // Deleted on Meta: drop locally (templates using them keep a null reference).
      const stale = trx.from('waba_templates').where('channel_id', channel.id)
      if (seen.length) stale.whereNotIn('meta_id', seen)
      await stale.delete()
    })
    return remote.length
  }

  static async wabaTemplates(userId: string) {
    return WabaTemplate.query()
      .whereIn(
        'channel_id',
        db.from('channels').where('user_id', userId).whereNull('deleted_at').select('id')
      )
      .orderBy('name')
  }

  // --- output -----------------------------------------------------------------

  static async toJson(template: MessageTemplate) {
    if (template.mediaFileId && !template.$preloaded.mediaFile) {
      await template.load('mediaFile')
    }
    return {
      id: template.id,
      groupId: template.groupId,
      name: template.name,
      type: template.type,
      body: template.body,
      media: await MediaService.toJson(template.mediaFile),
      poll: template.poll,
      wabaTemplateId: template.wabaTemplateId,
      wabaParams: template.wabaParams,
      updatedAt: template.updatedAt?.toISO() ?? template.createdAt.toISO(),
    }
  }

  static wabaJson(waba: WabaTemplate) {
    return {
      id: waba.id,
      channelId: waba.channelId,
      name: waba.name,
      language: waba.language,
      category: waba.category,
      status: waba.status,
      components: waba.components,
      syncedAt: waba.syncedAt.toISO(),
    }
  }
}
