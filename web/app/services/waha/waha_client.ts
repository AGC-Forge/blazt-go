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

/** WAHA webhook events we subscribe to per session. */
export const WAHA_WEBHOOK_EVENTS = [
  'message',
  'message.any',
  'message.ack',
  'message.revoked',
  'message.waiting',
  'message.reaction',
  'message.deleted',
  'session.status',
  'engine.event',
  'presence.update',
  'call.received',
  'call.accepted',
  'call.rejected',
] as const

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
        throw new Error(`WAHA ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`)
      }
      return data as T
    } finally {
      clearTimeout(timer)
    }
  }

  /** Create + start a session wired to our webhook receiver. */
  async createSession(name: string, webhookUrl: string, webhookSecret: string) {
    return this.#request('POST', '/api/sessions', {
      name,
      start: true,
      config: {
        webhooks: [
          {
            url: webhookUrl,
            events: WAHA_WEBHOOK_EVENTS,
            hmac: { key: webhookSecret },
            retries: { attempts: 3, delaySeconds: 2 },
          },
        ],
      },
    })
  }

  async getSession(name: string) {
    return this.#request('GET', `/api/sessions/${name}`)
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
    return this.#request('POST', `/api/${sessionName}/auth/request-code`, { phoneNumber })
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
    return this.#request('POST ', `/api/${sessionName}/auth/passkey/confirm`)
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
    return this.#request(
      'GET',
      `/api/contacts/check-exists?phone=${phoneNumber}&session=${session}`
    )
  }
}

export default new WahaClient()
