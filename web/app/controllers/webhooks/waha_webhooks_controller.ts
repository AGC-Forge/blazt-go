import type { HttpContext } from '@adonisjs/core/http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import Channel from '#models/channel'
import rabbitmq from '#services/queue/rabbitmq'
import { QUEUES } from '#services/queue/queues'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Receives WAHA events for one device. The body is signed with the device's
 * webhook secret (HMAC-SHA512 in `X-Webhook-Hmac`). Verified events go to the
 * `webhook.inbound` queue; this endpoint does no other work.
 */
export default class WahaWebhooksController {
  async handle({ request, response, params }: HttpContext) {
    if (!UUID.test(String(params.channelId))) return response.notFound()
    const channel = await Channel.find(params.channelId)
    if (!channel || !channel.webhookSecret || channel.deletedAt) return response.notFound()

    const raw = request.raw() ?? ''
    const signature = String(request.header('x-webhook-hmac') ?? '')
    const expected = createHmac('sha512', channel.webhookSecret).update(raw).digest('hex')
    const valid =
      signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    if (!valid) {
      logger.warn({ channelId: channel.id }, 'WAHA webhook with invalid signature')
      return response.unauthorized()
    }

    await rabbitmq.publish(QUEUES.webhookInbound, {
      source: 'waha',
      channelId: channel.id,
      receivedAt: Date.now(),
      body: request.body(),
    })
    return response.ok({ ok: true })
  }
}
