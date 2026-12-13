import type { HttpContext } from '@adonisjs/core/http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import rabbitmq from '#services/queue/rabbitmq'
import { QUEUES } from '#services/queue/queues'

/**
 * WhatsApp Cloud API webhook. One URL for the whole Meta app; events are routed
 * to a device by `metadata.phone_number_id` in the worker.
 */
export default class MetaWebhooksController {
  /** Subscription handshake (hub.challenge). */
  async verify({ request, response }: HttpContext) {
    const token = env.get('META_WEBHOOK_VERIFY_TOKEN')
    if (
      request.input('hub.mode') === 'subscribe' &&
      token &&
      request.input('hub.verify_token') === token
    ) {
      return response.ok(String(request.input('hub.challenge') ?? ''))
    }
    return response.forbidden()
  }

  async handle({ request, response }: HttpContext) {
    const secret = env.get('META_APP_SECRET')
    if (!secret) {
      logger.error('META_APP_SECRET is not set, rejecting Meta webhook')
      return response.serviceUnavailable()
    }
    const signature = String(request.header('x-hub-signature-256') ?? '')
    const expected = `sha256=${createHmac('sha256', secret)
      .update(request.raw() ?? '')
      .digest('hex')}`
    const valid =
      signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    if (!valid) {
      logger.warn('Meta webhook with invalid signature')
      return response.unauthorized()
    }

    await rabbitmq.publish(QUEUES.webhookInbound, {
      source: 'meta',
      receivedAt: Date.now(),
      body: request.body(),
    })
    return response.ok({ ok: true })
  }
}
