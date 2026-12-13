import env from '#start/env'
import wahaClient from '#services/waha/waha_client'
import type { PasskeyAssertionPayload } from '#services/waha/waha_client'
import type Channel from '#models/channel'

/**
 * Orchestrates a channel's WAHA session lifecycle (connect / QR / status /
 * disconnect) and keeps the channel row's status in sync. Used by the channel
 * controller and, later, by reconnection jobs.
 */
/** WAHA session status → our channel status. */
export const WAHA_STATUS_MAP: Record<string, string> = {
  STARTING: 'connecting',
  SCAN_QR_CODE: 'connecting',
  PAIRING: 'connecting',
  CONNECTED: 'connected',
  LOGGED_OUT: 'disconnected',
  STOPPED: 'disconnected',
  ERROR: 'failed',
  WORKING: 'connected',
  FAILED: 'failed',
}

export default class WahaSessionService {
  /** URL WAHA should POST inbound events to for this channel. */
  static webhookUrl(channel: Channel): string {
    // WAHA runs inside docker, so it needs an address it can reach (not localhost).
    const base = (env.get('WAHA_WEBHOOK_BASE_URL') ?? env.get('APP_URL')).replace(/\/+$/, '')
    return `${base}/webhooks/waha/${channel.id}`
  }

  static async connect(channel: Channel): Promise<Channel> {
    channel.status = 'connecting'
    await channel.save()
    await wahaClient.createSession(
      channel.wahaSessionName!,
      this.webhookUrl(channel),
      channel.webhookSecret!
    )
    return channel
  }

  static async disconnect(channel: Channel): Promise<Channel> {
    // Best-effort teardown; ignore errors from an already-stopped session.
    await wahaClient.logoutSession(channel.wahaSessionName!).catch(() => {})
    await wahaClient.stopSession(channel.wahaSessionName!).catch(() => {})
    channel.status = 'disconnected'
    await channel.save()
    return channel
  }

  static async remove(channel: Channel): Promise<void> {
    await wahaClient.logoutSession(channel.wahaSessionName!).catch(() => {})
    await wahaClient.deleteSession(channel.wahaSessionName!).catch(() => {})
  }

  static status(channel: Channel) {
    return wahaClient.getSession(channel.wahaSessionName!)
  }

  /**
   * Fetch the live WAHA session and reconcile the channel's stored status with
   * it. Lets status polling reflect reality even if the `session.status`
   * webhook never reached us (e.g. unreachable webhook URL in local dev).
   */
  static async syncStatus(channel: Channel): Promise<unknown> {
    const session = await this.status(channel)
    const wahaStatus = (session as { status?: string } | null)?.status
    const mapped = wahaStatus ? WAHA_STATUS_MAP[wahaStatus] : undefined
    if (mapped && mapped !== channel.status) {
      channel.status = mapped
      await channel.save()
    }
    return session
  }

  static qr(channel: Channel) {
    return wahaClient.getQrImage(channel.wahaSessionName!)
  }

  static requestCodedPairing(channel: Channel) {
    return wahaClient.requestCode(channel.wahaSessionName!, channel.externalId!)
  }

  static getPasskeyChallenge(channel: Channel) {
    return wahaClient.getPasskeyChallenge(channel.wahaSessionName!)
  }

  static submitPasskeyAssertion(channel: Channel, assertion: PasskeyAssertionPayload) {
    return wahaClient.submitPasskeyAssertion(channel.wahaSessionName!, assertion)
  }

  static getPasskeyConfirmation(channel: Channel) {
    return wahaClient.getPasskeyConfirmation(channel.wahaSessionName!)
  }

  static requestPasskeyConfirmation(channel: Channel) {
    return wahaClient.requestPasskeyConfirmation(channel.wahaSessionName!)
  }

  static checkRegisteredNumber(channel: Channel, phoneNumber: string) {
    return wahaClient.checkRegisteredNumber(channel.wahaSessionName!, phoneNumber)
  }
}
