import type Channel from '#models/channel'
import type MessageTemplate from '#models/message_template'
import WabaTemplate from '#models/waba_template'
import metaClient, { MetaApiError } from '#services/meta/meta_client'
import MinioService from '#services/storage/minio_service'
import { renderMessage, type RenderVars } from '#services/templates/message_render'
import wahaClient, { WahaError } from '#services/waha/waha_client'
import type { SenderSettings } from '#services/sender/sender_settings'

/**
 * Why a send failed.
 * - device: the device itself is not usable (logged out, session gone, bad token);
 *   the recipient is not to blame and is tried again later.
 * - permanent: retrying will not help (number not on WhatsApp, template rejected).
 * - otherwise: transient, retried with a delay.
 */
export class SendError extends Error {
  constructor(
    public code: string,
    public kind: 'device' | 'permanent' | 'transient' = 'transient'
  ) {
    super(code)
    this.name = 'SendError'
  }
}

export type SendResult = { messageId: string | null; message: string | null }

/** Which template types a device can send. */
export function templateTypesFor(channel: Channel) {
  return channel.isMeta ? ['waba'] : ['text', 'media', 'poll']
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const between = (min: number, max: number) => min + Math.random() * Math.max(0, max - min)

/**
 * "true_6281…@c.us_3EB0ABC" → "3EB0ABC". Sends and acks may serialise the same
 * message differently (chat id vs LID), the trailing key is stable.
 */
export function wahaMessageKey(id: string) {
  return id.includes('_') ? id.slice(id.lastIndexOf('_') + 1) : id
}

/** WAHA returns the id in a few shapes depending on engine and version. */
function wahaMessageId(res: any): string | null {
  const id = res?.id ?? res?.key?.id ?? res?._data?.id
  if (typeof id === 'string') return wahaMessageKey(id)
  if (id && typeof id._serialized === 'string') return wahaMessageKey(id._serialized)
  if (id && typeof id.id === 'string') return id.id
  return null
}

export default class MessageSender {
  static async send(
    channel: Channel,
    template: MessageTemplate,
    to: { phone: string; name: string | null },
    settings: SenderSettings
  ): Promise<SendResult> {
    const vars: RenderVars = { name: to.name, phone: to.phone }
    return channel.isMeta
      ? this.#sendMeta(channel, template, to.phone, vars)
      : this.#sendWaha(channel, template, to.phone, vars, settings)
  }

  static async #sendWaha(
    channel: Channel,
    template: MessageTemplate,
    phone: string,
    vars: RenderVars,
    settings: SenderSettings
  ): Promise<SendResult> {
    const session = channel.wahaSessionName
    if (!session) throw new SendError('device_offline', 'device')
    const chatId = `${phone.replace(/^\+/, '')}@c.us`
    const text = template.body ? renderMessage(template.body, vars) : null

    try {
      // Behave like a person: optionally read, then type for a moment.
      if (settings.markSeen) await wahaClient.sendSeen(session, chatId).catch(() => {})
      if (settings.typing && template.type !== 'poll') {
        await wahaClient.startTyping(session, chatId).catch(() => {})
        await sleep(between(settings.typingMin, settings.typingMax) * 1000)
        await wahaClient.stopTyping(session, chatId).catch(() => {})
      }

      if (template.type === 'text') {
        if (!text) throw new SendError('template_empty', 'permanent')
        return {
          messageId: wahaMessageId(await wahaClient.sendText(session, chatId, text)),
          message: text,
        }
      }
      if (template.type === 'media') {
        if (!template.mediaFileId) throw new SendError('media_missing', 'permanent')
        await template.load('mediaFile')
        const media = template.mediaFile
        if (!media || media.status !== 'ready') throw new SendError('media_missing', 'permanent')
        const res = await wahaClient.sendMedia(session, chatId, {
          type: media.kind === 'image' ? 'image' : media.kind === 'video' ? 'video' : 'document',
          url: await MinioService.presignedInternalUrl(media.objectKey, 60 * 60),
          mimetype: media.mime,
          filename: media.originalName ?? undefined,
          caption: text ?? undefined,
        })
        return { messageId: wahaMessageId(res), message: text }
      }
      if (template.type === 'poll' && template.poll) {
        const question = renderMessage(template.poll.question, vars)
        const res = await wahaClient.sendPoll(session, chatId, {
          name: question,
          options: template.poll.options,
          multipleAnswers: template.poll.multiple,
        })
        return { messageId: wahaMessageId(res), message: question }
      }
      throw new SendError('template_unsupported', 'permanent')
    } catch (error) {
      if (error instanceof SendError) throw error
      if (error instanceof WahaError) {
        // 422: session not WORKING; 404: session gone; 401: bad API key.
        if ([401, 404, 422].includes(error.status)) throw new SendError('device_offline', 'device')
        if (error.status === 400) throw new SendError('rejected', 'permanent')
      }
      throw new SendError('send_failed', 'transient')
    }
  }

  static async #sendMeta(
    channel: Channel,
    template: MessageTemplate,
    phone: string,
    vars: RenderVars
  ): Promise<SendResult> {
    if (template.type !== 'waba' || !template.wabaTemplateId) {
      throw new SendError('template_unsupported', 'permanent')
    }
    const waba = await WabaTemplate.find(template.wabaTemplateId)
    if (!waba) throw new SendError('waba_missing', 'permanent')
    if (waba.status !== 'APPROVED') throw new SendError('waba_not_approved', 'permanent')
    const token = channel.getCredential('accessToken')
    if (!token || !channel.externalId) throw new SendError('device_offline', 'device')

    const params = template.wabaParams ?? { header: [], body: [] }
    const text = (list: string[]) =>
      list.map((value) => ({ type: 'text', text: renderMessage(value, vars) || '-' }))
    const header = waba.components.find((c) => c.type === 'HEADER')
    const components: unknown[] = []
    if (header && header.format && header.format !== 'TEXT') {
      throw new SendError('waba_media_header', 'permanent')
    }
    if (params.header.length) components.push({ type: 'header', parameters: text(params.header) })
    if (params.body.length) components.push({ type: 'body', parameters: text(params.body) })

    const bodyText = waba.components.find((c) => c.type === 'BODY')?.text ?? ''
    const preview = bodyText.replace(/\{\{\s*(\d+)\s*\}\}/g, (m, n: string) => {
      const value = params.body[Number(n) - 1]
      return value ? renderMessage(value, vars) : m
    })

    try {
      const messageId = await metaClient.sendTemplate(
        token,
        channel.externalId,
        phone.replace(/^\+/, ''),
        {
          name: waba.name,
          language: waba.language,
          components,
        }
      )
      return { messageId, message: preview }
    } catch (error) {
      if (error instanceof MetaApiError) {
        if (error.status === 401 || error.status === 403)
          throw new SendError('device_offline', 'device')
        if (error.status === 400) throw new SendError('rejected', 'permanent')
      }
      throw new SendError('send_failed', 'transient')
    }
  }
}
