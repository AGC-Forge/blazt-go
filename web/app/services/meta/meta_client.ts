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

/** Graph `paging.next` is absolute and versioned; keep the path after the version. */
function nextPath(next: string) {
  const url = new URL(next)
  return url.pathname.replace(/^\/v[\d.]+/, '') + url.search
}

/** Minimal WhatsApp Cloud API (Graph API) client. One access token per device. */
class MetaClient {
  #base() {
    const origin = env.get('META_GRAPH_URL') ?? 'https://graph.facebook.com'
    return `${origin}/${env.get('META_GRAPH_API_VERSION') ?? 'v25.0'}`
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

  /** Sends an approved template message; returns Meta's message id. */
  async sendTemplate(
    token: string,
    phoneNumberId: string,
    to: string,
    template: { name: string; language: string; components: unknown[] }
  ) {
    const res = await this.#request<{ messages?: { id: string }[] }>(
      token,
      'POST',
      `/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: template.name,
          language: { code: template.language },
          components: template.components,
        },
      }
    )
    return res.messages?.[0]?.id ?? null
  }

  /** Every message template of a WhatsApp Business Account (follows paging). */
  async listTemplates(token: string, wabaId: string) {
    const templates: MetaTemplate[] = []
    let path: string | null =
      `/${encodeURIComponent(wabaId)}/message_templates?fields=id,name,language,status,category,components&limit=100`
    for (let page = 0; path && page < 50; page++) {
      const res: { data: MetaTemplate[]; paging?: { next?: string } } = await this.#request(
        token,
        'GET',
        path
      )
      templates.push(...res.data)
      // `next` is an absolute URL; keep only the path + query.
      path = res.paging?.next ? nextPath(res.paging.next) : null
    }
    return templates
  }
}

export type MetaTemplate = {
  id: string
  name: string
  language: string
  status: string
  category?: string
  components: { type: string; [key: string]: unknown }[]
}

export default new MetaClient()
