import env from '#start/env'
import logger from '@adonisjs/core/services/logger'

/**
 * HTTP client for the self-hosted WAHA cluster. Each WAHA engine runs as its
 * own container (gows / noweb / webjs) with a distinct base URL + API key; a
 * channel selects the engine and owns one WAHA "session".
 *
 * Endpoint paths target the current WAHA API. They are centralized here so a
 * WAHA version bump only touches this file.
 */
type EngineConfig = { url: string; apiKey: string }

const DEFAULT_URLS: string = 'http://localhost:3000'

/**
 * WAHA webhook events we subscribe to per session: connection state, delivery
 * acks (Phase 5) and inbound messages (STOP opt-out only, no inbox).
 */
export const WAHA_WEBHOOK_EVENTS = ['session.status', 'message', 'message.ack'] as const

export type WahaSessionStatus = 'STOPPED' | 'STARTING' | 'SCAN_QR_CODE' | 'WORKING' | 'FAILED'

export type WahaSession = {
  name: string
  status: WahaSessionStatus
  me?: { id: string; pushName?: string } | null
}

export type WahaVersion = { version: string; engine: string; tier: string }

export type WahaSendMedia = {
  type: 'image' | 'video' | 'audio' | 'document'
  url?: string
  data?: string // base64
  mimetype?: string
  filename?: string
  caption?: string
}

export type PasskeyAssertionPayload = {
  id: string
  rawId: string
  type: string
  response: {
    clientDataJSON: string
    authenticatorData: string
    signature: string
    userHandle: string
  }
}

export class WahaError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'WahaError'
  }
}

class WahaClient {
  #engineConfig(): EngineConfig {
    return {
      url: env.get(`WAHA_HOST`, DEFAULT_URLS),
      apiKey: env.get(`WAHA_GOWS_API_KEY`, ''),
    }
  }

  async #request<T = any>(
    method: string,
    path: string,
    body?: unknown,
    timeoutMs = 15000
  ): Promise<T> {
    const { url, apiKey } = this.#engineConfig()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(`${url}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Api-Key': apiKey,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })
      const text = await res.text()
      const data = text ? JSON.parse(text) : null
      if (!res.ok) {
        throw new WahaError(
          res.status,
          `WAHA ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`
        )
      }
      return data as T
    } finally {
      clearTimeout(timer)
    }
  }

  /** Server version + tier (CORE allows a single session named "default"). */
  async getVersion(): Promise<WahaVersion> {
    return this.#request('GET', '/api/server/version')
  }

  #sessionConfig(webhookUrl: string, webhookSecret: string) {
    return {
      webhooks: [
        {
          url: webhookUrl,
          events: WAHA_WEBHOOK_EVENTS,
          hmac: { key: webhookSecret },
          retries: { policy: 'exponential', attempts: 5, delaySeconds: 2 },
        },
      ],
    }
  }

  /** Create + start a session wired to our webhook receiver. */
  async createSession(name: string, webhookUrl: string, webhookSecret: string) {
    return this.#request<WahaSession>('POST', '/api/sessions', {
      name,
      start: true,
      config: this.#sessionConfig(webhookUrl, webhookSecret),
    })
  }

  /** Replace an existing session's config (webhook URL/secret). */
  async updateSession(name: string, webhookUrl: string, webhookSecret: string) {
    return this.#request<WahaSession>('PUT', `/api/sessions/${name}`, {
      name,
      config: this.#sessionConfig(webhookUrl, webhookSecret),
    })
  }

  async restartSession(name: string) {
    return this.#request<WahaSession>('POST', `/api/sessions/${name}/restart`)
  }

  async getSession(name: string) {
    return this.#request<WahaSession>('GET', `/api/sessions/${name}`)
  }

  async startSession(name: string) {
    return this.#request('POST', `/api/sessions/${name}/start`)
  }

  async stopSession(name: string) {
    return this.#request('POST', `/api/sessions/${name}/stop`)
  }

  async logoutSession(name: string) {
    return this.#request('POST', `/api/sessions/${name}/logout`)
  }

  async deleteSession(name: string) {
    return this.#request('DELETE', `/api/sessions/${name}`)
  }

  /** Fetch the pairing QR code as a base64 PNG data URI. */
  async getQrImage(name: string): Promise<string> {
    const { url, apiKey } = this.#engineConfig()
    const res = await fetch(`${url}/api/${name}/auth/qr?format=image`, {
      headers: { 'X-Api-Key': apiKey, 'Accept': 'image/png' },
    })
    if (!res.ok) {
      throw new Error(`WAHA QR ${name} -> ${res.status}`)
    }
    const buffer = Buffer.from(await res.arrayBuffer())
    return `data:image/png;base64,${buffer.toString('base64')}`
  }

  /** Request authentication code. */
  async requestCode(sessionName: string, phoneNumber: string) {
    return this.#request<{ code: string }>('POST', `/api/${sessionName}/auth/request-code`, {
      phoneNumber,
    })
  }

  /** Get the pending passkey (WebAuthn) challenge. */
  async getPasskeyChallenge(sessionName: string) {
    return this.#request('GET', `/api/${sessionName}/auth/passkey/challenge`)
  }

  /** Submit a WebAuthn passkey assertion to finish pairing. */
  async submitPasskeyAssertion(sessionName: string, assertion: PasskeyAssertionPayload) {
    return this.#request('POST', `/api/${sessionName}/auth/passkey`, {
      id: assertion.id,
      rawId: assertion.rawId,
      type: assertion.type || 'public-key',
      response: {
        clientDataJSON: assertion.response.clientDataJSON,
        authenticatorData: assertion.response.authenticatorData,
        signature: assertion.response.signature,
        userHandle: assertion.response.userHandle,
      },
    })
  }

  /** Get the pending passkey confirmation code. */
  async getPasskeyConfirmation(sessionName: string) {
    return this.#request('GET', `/api/${sessionName}/auth/passkey/confirmation`)
  }

  /** Confirm passkey pairing (only needed for the manual code case). */
  async requestPasskeyConfirmation(sessionName: string) {
    return this.#request('POST', `/api/${sessionName}/auth/passkey/confirm`)
  }

  async sendText(session: string, chatId: string, text: string, replyTo?: string) {
    return this.#request('POST', '/api/sendText', {
      session,
      chatId,
      text,
      reply_to: replyTo,
    })
  }

  async sendMedia(session: string, chatId: string, media: WahaSendMedia) {
    const endpoint =
      media.type === 'image'
        ? '/api/sendImage'
        : media.type === 'video'
          ? '/api/sendVideo'
          : media.type === 'audio'
            ? '/api/sendVoice'
            : '/api/sendFile'

    const file = media.url
      ? { url: media.url }
      : { data: media.data, mimetype: media.mimetype, filename: media.filename }

    return this.#request('POST', endpoint, {
      session,
      chatId,
      file,
      caption: media.caption,
    })
  }

  async sendPoll(
    session: string,
    chatId: string,
    poll: { name: string; options: string[]; multipleAnswers: boolean }
  ) {
    return this.#request('POST', '/api/sendPoll', { session, chatId, poll })
  }

  async startTyping(session: string, chatId: string) {
    return this.#request('POST', '/api/startTyping', { session, chatId })
  }

  async stopTyping(session: string, chatId: string) {
    return this.#request('POST', '/api/stopTyping', { session, chatId })
  }

  async sendSeen(session: string, chatId: string) {
    return this.#request('POST', '/api/sendSeen', { session, chatId })
  }

  /** Best-effort auto-reject of an incoming call (GOWS engine). */
  async rejectCall(session: string, callId: string) {
    try {
      return await this.#request('POST', `/api/${session}/calls/${callId}/reject`)
    } catch (error) {
      logger.warn({ err: error, session, callId }, 'failed to reject WAHA call')
      return null
    }
  }

  /** Check phone number is registered in WhatsApp */
  async checkRegisteredNumber(session: string, phoneNumber: string) {
    return this.#request<{ numberExists?: boolean; exists?: boolean; chatId?: string }>(
      'GET',
      `/api/contacts/check-exists?phone=${phoneNumber}&session=${session}`
    )
  }
}

export default new WahaClient()
