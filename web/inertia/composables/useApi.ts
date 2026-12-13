/**
 * Minimal fetch wrapper for the app JSON API. Sends the XSRF token on
 * state-changing requests (Shield reads X-XSRF-TOKEN), keeps the session cookie,
 * and parses JSON responses.
 */
export class ApiError extends Error {
  status: number
  /** Field errors from a 422 validation response, keyed by field name. */
  fields: Record<string, string>
  data: any
  constructor(status: number, message: string, data: any = null) {
    super(message)
    this.status = status
    this.name = 'ApiError'
    this.data = data
    this.fields = {}
    for (const e of data?.errors ?? []) {
      if (e?.field && !this.fields[e.field]) this.fields[e.field] = e.message
    }
  }
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^|; )' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[2]) : null
}

async function request<T>(url: string, method: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (method !== 'GET') {
    // The browser sets the multipart boundary itself for FormData.
    if (!isForm) headers['Content-Type'] = 'application/json'
    const xsrf = getCookie('XSRF-TOKEN')
    if (xsrf) headers['X-XSRF-TOKEN'] = xsrf
  }

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  })

  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const message = data?.message || data?.errors?.[0]?.message || res.statusText
    throw new ApiError(res.status, message, data)
  }
  return data as T
}

export const api = {
  get: <T = any>(url: string) => request<T>(url, 'GET'),
  post: <T = any>(url: string, body?: unknown) => request<T>(url, 'POST', body),
  put: <T = any>(url: string, body?: unknown) => request<T>(url, 'PUT', body),
  patch: <T = any>(url: string, body?: unknown) => request<T>(url, 'PATCH', body),
  del: <T = any>(url: string) => request<T>(url, 'DELETE'),
}

export function useApi() {
  return api
}
