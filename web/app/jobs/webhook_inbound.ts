import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import Channel from '#models/channel'
import DeviceService from '#services/devices/device_service'
import type { WahaSessionStatus } from '#services/waha/waha_client'

type WahaJob = { source: 'waha'; channelId: string; body: any }
type MetaJob = { source: 'meta'; body: any }
export type WebhookInboundJob = WahaJob | MetaJob

/**
 * Handles verified webhook events.
 * Phase 1: device connection state. Delivery acks and STOP opt-out arrive in
 * later phases (they are ignored here for now).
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
    default:
      // Any event proves the session is alive.
      channel.lastSeenAt = DateTime.now()
      await channel.save()
  }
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
    }
  }
}
