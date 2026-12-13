import logger from '@adonisjs/core/services/logger'
import typesenseConfig from '#config/typesense'

export class TypesenseError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
  }
}

/**
 * Minimal Typesense HTTP client (only what the search layer needs), on fetch.
 * `enabled` is false when no API key is configured: callers then fall back to Postgres.
 */
class Typesense {
  get enabled() {
    return Boolean(typesenseConfig.apiKey)
  }

  #base() {
    const node = typesenseConfig.nodes[0]
    return `${node.protocol}://${node.host}:${node.port}`
  }

  async request<T = any>(
    method: string,
    path: string,
    body?: unknown,
    options: { raw?: string; contentType?: string; timeoutMs?: number } = {}
  ): Promise<T> {
    const res = await fetch(this.#base() + path, {
      method,
      headers: {
        'X-TYPESENSE-API-KEY': typesenseConfig.apiKey,
        'Content-Type': options.contentType ?? 'application/json',
      },
      body: options.raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: AbortSignal.timeout(
        options.timeoutMs ?? typesenseConfig.connectionTimeoutSeconds * 1000
      ),
    })
    const text = await res.text()
    if (!res.ok) {
      let message = text
      try {
        message = JSON.parse(text).message ?? text
      } catch {}
      throw new TypesenseError(`Typesense ${method} ${path}: ${res.status} ${message}`, res.status)
    }
    if (options.contentType === 'text/plain') return text as T
    return (text ? JSON.parse(text) : {}) as T
  }

  async healthy() {
    if (!this.enabled) return false
    try {
      const res = await this.request<{ ok: boolean }>('GET', '/health', undefined, {
        timeoutMs: 1500,
      })
      return res.ok === true
    } catch {
      return false
    }
  }

  #ensured = new Set<string>()

  /** Create the collection once per process when it does not exist yet. */
  async ensureCollection(schema: { name: string; [key: string]: unknown }) {
    if (this.#ensured.has(schema.name)) return
    try {
      await this.request('GET', `/collections/${schema.name}`)
    } catch (error) {
      if (!(error instanceof TypesenseError) || error.status !== 404) throw error
      try {
        await this.request('POST', '/collections', schema)
        logger.info({ collection: schema.name }, 'typesense collection created')
      } catch (createError) {
        // Another process created it first.
        if (!(createError instanceof TypesenseError) || createError.status !== 409)
          throw createError
      }
    }
    this.#ensured.add(schema.name)
  }

  async dropCollection(name: string) {
    this.#ensured.delete(name)
    try {
      await this.request('DELETE', `/collections/${name}`)
    } catch (error) {
      if (!(error instanceof TypesenseError) || error.status !== 404) throw error
    }
  }

  /** Bulk upsert; throws when any document is rejected. */
  async upsert(collection: string, documents: Record<string, unknown>[]) {
    if (!documents.length) return
    const raw = documents.map((d) => JSON.stringify(d)).join('\n')
    const out = await this.request<string>(
      'POST',
      `/collections/${collection}/documents/import?action=upsert`,
      undefined,
      { raw, contentType: 'text/plain', timeoutMs: 30_000 }
    )
    const failed = out
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .filter((r) => !r.success)
    if (failed.length) {
      throw new Error(`Typesense rejected ${failed.length} documents: ${failed[0].error}`)
    }
  }

  async deleteByFilter(collection: string, filterBy: string) {
    try {
      await this.request(
        'DELETE',
        `/collections/${collection}/documents?filter_by=${encodeURIComponent(filterBy)}&batch_size=1000`,
        undefined,
        { timeoutMs: 60_000 }
      )
    } catch (error) {
      if (!(error instanceof TypesenseError) || error.status !== 404) throw error
    }
  }

  async search<T = any>(collection: string, params: Record<string, string | number>) {
    const qs = new URLSearchParams(
      Object.entries(params).map(([k, v]) => [k, String(v)])
    ).toString()
    return this.request<{
      found: number
      page: number
      hits: { document: T }[]
      facet_counts?: { field_name: string; counts: { value: string; count: number }[] }[]
    }>('GET', `/collections/${collection}/documents/search?${qs}`)
  }
}

const typesense = new Typesense()
export default typesense
