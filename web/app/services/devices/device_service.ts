import { randomBytes, randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import Channel from '#models/channel'
import centrifugo from '#services/realtime/centrifugo_service'
import wahaClient, { WahaError, type WahaSession } from '#services/waha/waha_client'
import metaClient, { MetaApiError } from '#services/meta/meta_client'
import { WAHA_STATUS_MAP, digitsOnly, phoneFromWahaId } from '#services/devices/device_status'
import DeviceTransformer from '#transformers/device_transformer'
import { toPlain } from '#transformers/plain'

/** A failure the user can act on; `code` maps to `messages.devices.errors.<code>`. */
export class DeviceError extends Error {
  constructor(
    public code: string,
    message?: string
  ) {
    super(message ?? code)
    this.name = 'DeviceError'
  }
}

export type WahaConnectMethod = 'qr' | 'pairing_code'

/**
 * Device lifecycle for both channel types. Keeps the `channels` row in sync
 * with the provider and pushes every change to the owner over Centrifugo.
 */
export default class DeviceService {
  static webhookUrl(channel: Channel): string {
    const base = (env.get('WAHA_WEBHOOK_BASE_URL') ?? env.get('APP_URL')).replace(/\/+$/, '')
    return `${base}/webhooks/waha/${channel.id}`
  }

  // --- create ---------------------------------------------------------------

  static async createWaha(
    userId: string,
    input: { name: string; method: WahaConnectMethod; phoneNumber?: string | null }
  ): Promise<Channel> {
    // Every device gets its own WAHA session (stored in Postgres by WAHA).
    const id = randomUUID()
    const sessionName = `bg_${id.replace(/-/g, '').slice(0, 16)}`

    const channel = await Channel.create({
      id,
      userId,
      type: 'whatsapp_waha',
      name: input.name,
      status: 'connecting',
      wahaSessionName: sessionName,
      webhookSecret: randomBytes(24).toString('hex'),
      connectMethod: input.method,
      phoneNumber: input.method === 'pairing_code' ? digitsOnly(input.phoneNumber) : null,
      credentials: {},
      settings: {},
    })

    try {
      await this.#startWahaSession(channel)
    } catch (error) {
      await channel.delete()
      throw error
    }
    await this.publish(channel)
    return channel
  }

  static async createMeta(
    userId: string,
    input: { name: string; accessToken: string; phoneNumberId: string; wabaId: string }
  ): Promise<Channel> {
    const duplicate = await Channel.query()
      .withScopes((s) => s.active())
      .where('type', 'whatsapp_meta')
      .where('external_id', input.phoneNumberId)
      .first()
    if (duplicate) throw new DeviceError('meta_duplicate')

    const profile = await this.#validateMeta(input.accessToken, input.phoneNumberId)

    const channel = new Channel()
    channel.fill({
      userId,
      type: 'whatsapp_meta',
      name: input.name,
      status: 'connected',
      externalId: input.phoneNumberId,
      phoneNumber: digitsOnly(profile.display_phone_number),
      displayName: profile.verified_name,
      connectedAt: DateTime.now(),
      lastSeenAt: DateTime.now(),
      credentials: {},
      settings: { wabaId: input.wabaId, qualityRating: profile.quality_rating ?? null },
    })
    channel.setCredential('accessToken', input.accessToken)
    await channel.save()
    await this.publish(channel)
    return channel
  }

  // --- WAHA connect helpers -------------------------------------------------

  /** Create the WAHA session, or re-point and start it if it already exists. */
  static async #startWahaSession(channel: Channel) {
    const name = channel.wahaSessionName!
    const url = this.webhookUrl(channel)
    try {
      await wahaClient.createSession(name, url, channel.webhookSecret!)
    } catch (error) {
      if (!(error instanceof WahaError) || ![409, 422].includes(error.status)) {
        throw new DeviceError('waha_unreachable', (error as Error).message)
      }
      // Session already exists (e.g. "default" on WAHA Core): update and start it.
      await wahaClient.updateSession(name, url, channel.webhookSecret!)
      await wahaClient.startSession(name).catch(() => {})
    }
  }

  /** Waits until the session leaves STARTING (WAHA needs a moment before QR/pairing). */
  static async #waitForSession(channel: Channel, timeoutMs = 15_000): Promise<WahaSession> {
    const deadline = Date.now() + timeoutMs
    let session = await wahaClient.getSession(channel.wahaSessionName!)
    while (session.status === 'STARTING' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      session = await wahaClient.getSession(channel.wahaSessionName!)
    }
    return session
  }

  static async qr(channel: Channel): Promise<{ qr: string | null; status: string }> {
    this.#assertWaha(channel)
    const session = await this.#waitForSession(channel)
    await this.applyWahaSession(channel, session)
    if (session.status !== 'SCAN_QR_CODE') return { qr: null, status: session.status }
    return { qr: await wahaClient.getQrImage(channel.wahaSessionName!), status: session.status }
  }

  static async pairingCode(channel: Channel, phoneNumber?: string | null): Promise<string> {
    this.#assertWaha(channel)
    const phone = digitsOnly(phoneNumber) ?? channel.phoneNumber
    if (!phone) throw new DeviceError('phone_required')
    const session = await this.#waitForSession(channel)
    if (session.status !== 'SCAN_QR_CODE') throw new DeviceError('not_waiting_for_login')

    if (phone !== channel.phoneNumber || channel.connectMethod !== 'pairing_code') {
      channel.merge({ phoneNumber: phone, connectMethod: 'pairing_code' })
      await channel.save()
    }
    const { code } = await wahaClient.requestCode(channel.wahaSessionName!, phone)
    return code
  }

  // --- status ---------------------------------------------------------------

  /** Apply a WAHA session snapshot (from a webhook or a poll). Publishes on change. */
  static async applyWahaSession(
    channel: Channel,
    session: Pick<WahaSession, 'status' | 'me'>
  ): Promise<Channel> {
    const status = WAHA_STATUS_MAP[session.status] ?? channel.channelStatus
    const wasConnected = channel.status === 'connected'
    const before = JSON.stringify([channel.status, channel.phoneNumber, channel.displayName])

    channel.status = status
    channel.lastSeenAt = DateTime.now()
    if (status === 'connected') {
      channel.phoneNumber = phoneFromWahaId(session.me?.id) ?? channel.phoneNumber
      channel.displayName = session.me?.pushName ?? channel.displayName
      channel.lastError = null
      if (!wasConnected) channel.connectedAt = DateTime.now()
    }
    if (status === 'failed') channel.lastError = 'WAHA session failed'
    await channel.save()

    const after = JSON.stringify([channel.status, channel.phoneNumber, channel.displayName])
    if (before !== after) await this.publish(channel, { providerStatus: session.status })
    return channel
  }

  /** Re-read the provider state. */
  static async sync(channel: Channel): Promise<Channel> {
    if (channel.isRemoved) return channel
    if (channel.isWaha) {
      try {
        const session = await wahaClient.getSession(channel.wahaSessionName!)
        return await this.applyWahaSession(channel, session)
      } catch (error) {
        if (error instanceof WahaError && error.status === 404) {
          return this.#setStatus(channel, 'disconnected', 'Session not found in WAHA')
        }
        throw new DeviceError('waha_unreachable', (error as Error).message)
      }
    }
    try {
      const profile = await this.#validateMeta(
        channel.getCredential('accessToken') ?? '',
        channel.externalId ?? ''
      )
      channel.displayName = profile.verified_name
      channel.lastSeenAt = DateTime.now()
      return await this.#setStatus(channel, 'connected', null)
    } catch (error) {
      if (error instanceof DeviceError && error.code === 'meta_invalid') {
        return this.#setStatus(channel, 'failed', error.message)
      }
      throw error
    }
  }

  // --- actions --------------------------------------------------------------

  /** WAHA: start (or recreate) the session; a logged-out session shows a new QR. Meta: re-validate. */
  static async reconnect(channel: Channel): Promise<Channel> {
    if (channel.isMeta) return this.sync(channel)
    await this.#setStatus(channel, 'connecting', null)
    try {
      const session = await wahaClient.getSession(channel.wahaSessionName!)
      if (session.status === 'STOPPED' || session.status === 'FAILED') {
        await wahaClient.startSession(channel.wahaSessionName!)
      } else if (session.status === 'WORKING') {
        return this.applyWahaSession(channel, session)
      }
    } catch (error) {
      if (!(error instanceof WahaError) || error.status !== 404) {
        throw new DeviceError('waha_unreachable', (error as Error).message)
      }
      await this.#startWahaSession(channel)
    }
    return channel
  }

  /** WAHA: restart the session process (keeps the login). */
  static async restart(channel: Channel): Promise<Channel> {
    this.#assertWaha(channel)
    await wahaClient.restartSession(channel.wahaSessionName!).catch((error) => {
      throw new DeviceError('waha_unreachable', (error as Error).message)
    })
    return this.#setStatus(channel, 'connecting', null)
  }

  /** WAHA: log the number out (a new QR/pairing is needed). Meta: mark disconnected. */
  static async logout(channel: Channel): Promise<Channel> {
    if (channel.isWaha) {
      await wahaClient.logoutSession(channel.wahaSessionName!).catch(() => {})
    }
    return this.#setStatus(channel, 'disconnected', null)
  }

  /** Soft delete: the WAHA session is deleted, the row stays for stats. */
  static async remove(channel: Channel): Promise<void> {
    if (channel.isWaha && channel.wahaSessionName) {
      const name = channel.wahaSessionName
      await wahaClient.logoutSession(name).catch(() => {})
      await wahaClient.deleteSession(name).catch((error) => {
        logger.warn({ err: error, session: name }, 'failed to delete WAHA session')
      })
    }
    channel.merge({
      status: 'disconnected',
      deletedAt: DateTime.now(),
      // Frees the unique session name ("default" on WAHA Core) for a new device.
      wahaSessionName: null,
      credentials: {},
    })
    await channel.save()
    await centrifugo.publish(centrifugo.userChannel(channel.userId), {
      type: 'device.removed',
      id: channel.id,
    })
  }

  /** Heartbeat used by the scheduler: re-sync every live WAHA device. */
  static async syncAllWaha(): Promise<void> {
    const channels = await Channel.query()
      .withScopes((s) => s.active())
      .where('type', 'whatsapp_waha')
    for (const channel of channels) {
      await this.sync(channel).catch((error) => {
        logger.warn({ err: error, channelId: channel.id }, 'device heartbeat failed')
      })
    }
  }

  // --- internals ------------------------------------------------------------

  /** The browser-facing device shape (never includes secrets). */
  static toJson(channel: Channel) {
    return toPlain(DeviceTransformer.transform(channel))
  }

  static async publish(channel: Channel, extra: Record<string, unknown> = {}) {
    await centrifugo.publish(centrifugo.userChannel(channel.userId), {
      type: 'device.updated',
      device: await DeviceService.toJson(channel),
      ...extra,
    })
  }

  static async #setStatus(channel: Channel, status: string, lastError: string | null) {
    const changed = channel.status !== status || channel.lastError !== lastError
    channel.merge({ status, lastError })
    if (status === 'connected' && !channel.connectedAt) channel.connectedAt = DateTime.now()
    await channel.save()
    if (changed) await this.publish(channel)
    return channel
  }

  static #assertWaha(channel: Channel) {
    if (!channel.isWaha || !channel.wahaSessionName) throw new DeviceError('not_waha')
  }

  static async #validateMeta(token: string, phoneNumberId: string) {
    try {
      return await metaClient.getPhoneNumber(token, phoneNumberId)
    } catch (error) {
      if (error instanceof MetaApiError && error.status >= 400 && error.status < 500) {
        throw new DeviceError('meta_invalid', error.message)
      }
      throw new DeviceError('meta_unreachable', (error as Error).message)
    }
  }
}
