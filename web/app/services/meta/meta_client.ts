import env from '#start/env'

export type MetaPhoneNumber = {
  id: string
  display_phone_number: string
  verified_name: string
  quality_rating?: string
  code_verification_status?: string
}

export class MetaApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'MetaApiError'
  }
}

/** Minimal WhatsApp Cloud API (Graph API) client. One access token per device. */
class MetaClient {
  #base() {
    return `https://graph.facebook.com/${env.get('META_GRAPH_API_VERSION') ?? 'v25.0'}`
  }

  async #request<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15_000)
    try {
      const res = await fetch(`${this.#base()}${path}`, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })
      const data = (await res.json().catch(() => null)) as any
      if (!res.ok) {
        const message = data?.error?.message ?? `Meta API ${res.status}`
        throw new MetaApiError(res.status, message)
      }
      return data as T
    } finally {
      clearTimeout(timer)
    }
  }

  /** Validates the token + phone number id and returns the number's profile. */
  getPhoneNumber(token: string, phoneNumberId: string) {
    return this.#request<MetaPhoneNumber>(
      token,
      'GET',
      `/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating,code_verification_status`
    )
  }
}

export default new MetaClient()
