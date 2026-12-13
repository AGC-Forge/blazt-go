import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import Channel from '#models/channel'
import DeviceService from '#services/devices/device_service'
import CampaignService from '#services/sender/campaign_service'
import { wahaMessageKey } from '#services/sender/message_sender'
import type { WahaSessionStatus } from '#services/waha/waha_client'

type WahaJob = { source: 'waha'; channelId: string; body: any }
type MetaJob = { source: 'meta'; body: any }
export type WebhookInboundJob = WahaJob | MetaJob

/**
 * Handles verified webhook events.
 * - device connection state (WAHA session.status, any event = alive)
 * - delivery / read receipts of campaign messages (WAHA message.ack, Meta statuses)
 * - STOP opt-out from incoming messages
 */
export default async function webhookInbound(job: WebhookInboundJob) {
  if (job.source === 'waha') return handleWaha(job)
  return handleMeta(job)
}

async function handleWaha({ channelId, body }: WahaJob) {
  const channel = await Channel.find(channelId)
  if (!channel || channel.deletedAt) return

  switch (body?.event) {
    case 'session.status': {
      const status = body?.payload?.status as WahaSessionStatus | undefined
      if (!status) return
      await DeviceService.applyWahaSession(channel, { status, me: body?.me ?? null })
      return
    }
    case 'message.ack': {
      const id = wahaId(body?.payload?.id)
      const ack = Number(body?.payload?.ack)
      if (id && ack >= 2) await CampaignService.applyReceipt(id, ack >= 3 ? 'read' : 'delivered')
      if (id && ack === -1) await CampaignService.applyReceipt(id, 'failed', 'not_delivered')
      break
    }
    case 'message': {
      const payload = body?.payload
      const phone = phoneFromChatId(payload?.from)
      if (!payload?.fromMe && phone && typeof payload?.body === 'string') {
        await CampaignService.optOut(channel.userId, phone, payload.body)
      }
      break
    }
  }
  // Any event proves the session is alive.
  channel.lastSeenAt = DateTime.now()
  await channel.save()
}

/** WAHA message ids are strings or { _serialized }; stored by their key part. */
function wahaId(id: unknown): string | null {
  const raw = typeof id === 'string' ? id : (id as any)?._serialized
  return typeof raw === 'string' ? wahaMessageKey(raw) : null
}

/** "6281234567890@c.us" / "@s.whatsapp.net" → "+6281234567890". LID chats carry no number. */
function phoneFromChatId(chatId: unknown): string | null {
  if (typeof chatId !== 'string') return null
  const match = chatId.match(/^(\d{6,15})@(c\.us|s\.whatsapp\.net)$/)
  return match ? `+${match[1]}` : null
}

async function handleMeta({ body }: MetaJob) {
  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const phoneNumberId = change?.value?.metadata?.phone_number_id
      if (!phoneNumberId) continue
      const channel = await Channel.query()
        .withScopes((s) => s.active())
        .where('type', 'whatsapp_meta')
        .where('external_id', String(phoneNumberId))
        .first()
      if (!channel) {
        logger.warn({ phoneNumberId }, 'Meta webhook for unknown phone number id')
        continue
      }
      channel.lastSeenAt = DateTime.now()
      await channel.save()

      for (const status of change?.value?.statuses ?? []) {
        if (!status?.id) continue
        if (status.status === 'delivered')
          await CampaignService.applyReceipt(status.id, 'delivered')
        if (status.status === 'read') await CampaignService.applyReceipt(status.id, 'read')
        if (status.status === 'failed') {
          const code = status.errors?.[0]?.code
          await CampaignService.applyReceipt(
            status.id,
            'failed',
            code ? `meta_${code}` : 'not_delivered'
          )
        }
      }
      for (const message of change?.value?.messages ?? []) {
        const text = message?.text?.body ?? message?.button?.text
        if (message?.from && typeof text === 'string') {
          await CampaignService.optOut(
            channel.userId,
            `+${String(message.from).replace(/\D/g, '')}`,
            text
          )
        }
      }
    }
  }
}
