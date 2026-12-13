import env from '#start/env'
import { createHmac } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'

/**
 * Centrifugo integration.
 *
 * - Connection tokens authenticate a websocket connection (claim `sub` = user id).
 *   Centrifugo then auto-subscribes the user to their personal channel `user:#{id}`.
 * - Every other channel needs a subscription token, which `canSubscribe()` only
 *   allows for channels scoped to the requesting user (or `admin:*` for admins).
 * - `publish()` is a server-to-server HTTP call used by web and workers.
 *
 * Channel scheme (namespaces in docker/centrifugo/config.json):
 *   user:#{userId}                       personal notifications
 *   device:{userId}.{channelId}          device status, QR, pairing code
 *   campaign:{userId}.{campaignId}       sender progress
 *   validation:{userId}.{runId}          number validation progress
 *   admin:system                         system events for admins
 */
const TOKEN_TTL_SECONDS = 60 * 60 * 8 // 8h connection token
const SUB_TTL_SECONDS = 60 * 60 // 1h subscription token

const USER_SCOPED_NAMESPACES = ['device', 'campaign', 'validation'] as const

function signJwt(payload: Record<string, unknown>, secret: string): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const data = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}`
  const signature = createHmac('sha256', secret).update(data).digest('base64url')
  return `${data}.${signature}`
}

class CentrifugoService {
  #secret() {
    return env.get('CENTRIFUGO_TOKEN_SECRET')
  }

  #apiUrl() {
    return env.get('CENTRIFUGO_URL').replace(/\/+$/, '')
  }

  // --- channel names ------------------------------------------------------
  userChannel(userId: string) {
    return `user:#${userId}`
  }

  deviceChannel(userId: string, channelId: string) {
    return `device:${userId}.${channelId}`
  }

  campaignChannel(userId: string, campaignId: string) {
    return `campaign:${userId}.${campaignId}`
  }

  validationChannel(userId: string, runId: string) {
    return `validation:${userId}.${runId}`
  }

  adminChannel() {
    return 'admin:system'
  }

  /** Whether a user may receive a subscription token for this channel. */
  canSubscribe(channel: string, user: { id: string; isAdmin: boolean }): boolean {
    const [namespace, rest] = channel.split(':', 2)
    if (!rest) return false
    if (namespace === 'admin') return user.isAdmin
    if (!(USER_SCOPED_NAMESPACES as readonly string[]).includes(namespace)) return false
    return rest.startsWith(`${user.id}.`)
  }

  // --- tokens -------------------------------------------------------------
  connectionToken(userId: string): string {
    const now = Math.floor(Date.now() / 1000)
    return signJwt({ sub: userId, iat: now, exp: now + TOKEN_TTL_SECONDS }, this.#secret())
  }

  subscriptionToken(userId: string, channel: string): string {
    const now = Math.floor(Date.now() / 1000)
    return signJwt({ sub: userId, channel, iat: now, exp: now + SUB_TTL_SECONDS }, this.#secret())
  }

  /** Node info (version, clients); throws when Centrifugo does not answer. */
  async info(): Promise<{ version: string; clients: number; nodes: number }> {
    const res = await fetch(`${this.#apiUrl()}/api/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': env.get('CENTRIFUGO_API_KEY') },
      body: '{}',
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const body = (await res.json()) as any
    const nodes = body?.result?.nodes ?? []
    return {
      version: nodes[0]?.version ?? '?',
      clients: nodes.reduce((n: number, node: any) => n + Number(node.num_clients ?? 0), 0),
      nodes: nodes.length,
    }
  }

  // --- publish ------------------------------------------------------------
  async publish(channel: string, data: unknown): Promise<void> {
    try {
      const res = await fetch(`${this.#apiUrl()}/api/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': env.get('CENTRIFUGO_API_KEY'),
        },
        body: JSON.stringify({ channel, data }),
      })
      if (!res.ok) {
        logger.error({ channel, status: res.status }, 'centrifugo publish failed')
      }
    } catch (error) {
      // Realtime is best-effort: a broadcast failure must never break the pipeline.
      logger.error({ err: error, channel }, 'centrifugo publish error')
    }
  }
}

export default new CentrifugoService()
