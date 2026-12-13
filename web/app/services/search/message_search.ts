import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import typesense from '#services/search/typesense'

/**
 * Message history search. Postgres (`campaign_recipients`) is the source of
 * truth; Typesense holds a copy for fast text search over large histories.
 *
 * Sync is pull based: a trigger moves `updated_at` on every write, and `sync()`
 * reads rows past a Redis cursor `(updated_at, id)`. Rows younger than
 * SETTLE_MS are left for the next run so a transaction that commits late is
 * not skipped. Without Typesense (no key, or down) search runs on Postgres.
 */

export const MESSAGES_COLLECTION = 'messages_v1'
const CURSOR_KEY = 'search:messages:cursor'
const LOCK_KEY = 'search:messages:sync'
const LOCK_MS = 120_000
const BATCH = 1000
const MAX_BATCHES = 50
const SETTLE_MS = 5000

const SCHEMA = {
  name: MESSAGES_COLLECTION,
  default_sorting_field: 'updated_at',
  token_separators: ['+', '-', '@', '.'],
  fields: [
    { name: 'user_id', type: 'string', facet: true },
    { name: 'campaign_id', type: 'string', facet: true },
    { name: 'campaign', type: 'string', optional: true },
    { name: 'channel_id', type: 'string', facet: true, optional: true },
    { name: 'device', type: 'string', optional: true },
    { name: 'phone', type: 'string', infix: true },
    { name: 'name', type: 'string', optional: true },
    { name: 'message', type: 'string', optional: true },
    { name: 'template', type: 'string', optional: true },
    { name: 'status', type: 'string', facet: true },
    { name: 'error', type: 'string', optional: true, index: false },
    { name: 'created_at', type: 'int64' },
    { name: 'updated_at', type: 'int64' },
    { name: 'sent_at', type: 'int64', optional: true },
    { name: 'delivered_at', type: 'int64', optional: true },
    { name: 'read_at', type: 'int64', optional: true },
  ],
}

export const HISTORY_STATUSES = [
  'pending',
  'sending',
  'sent',
  'delivered',
  'read',
  'failed',
  'skipped',
] as const

export type HistoryFilters = {
  q?: string
  status?: string
  campaignId?: string
  channelId?: string
  /** ISO dates (yyyy-mm-dd), inclusive, in `timezone`. */
  from?: string
  to?: string
  timezone: string
}

export type HistoryRow = {
  id: string
  campaignId: string
  campaign: string | null
  channelId: string | null
  device: string | null
  phone: string
  name: string | null
  message: string | null
  template: string | null
  status: string
  error: string | null
  createdAt: string
  updatedAt: string
  sentAt: string | null
  deliveredAt: string | null
  readAt: string | null
}

type Row = {
  id: string | number
  user_id: string
  campaign_id: string
  campaign: string | null
  channel_id: string | null
  device: string | null
  phone_e164: string
  name: string | null
  message: string | null
  template: string | null
  status: string
  error: string | null
  created_at: Date
  updated_at: Date
  sent_at: Date | null
  delivered_at: Date | null
  read_at: Date | null
  cursor_at: string
}

const ms = (d: Date | null) => (d ? new Date(d).getTime() : undefined)
const iso = (v: Date | number | null | undefined) =>
  v === null || v === undefined ? null : new Date(v).toISOString()

function rowsQuery() {
  return db
    .from('campaign_recipients as r')
    .join('campaigns as c', 'c.id', 'r.campaign_id')
    .leftJoin('channels as ch', 'ch.id', 'r.channel_id')
    .leftJoin('message_templates as t', 't.id', 'r.template_id')
    .select(
      'r.id',
      'r.user_id',
      'r.campaign_id',
      'c.name as campaign',
      'r.channel_id',
      'ch.name as device',
      'r.phone_e164',
      'r.name',
      'r.message',
      't.name as template',
      'r.status',
      'r.error',
      'r.created_at',
      'r.updated_at',
      'r.sent_at',
      'r.delivered_at',
      'r.read_at',
      // Exact (microsecond) cursor value: a JS Date would drop the microseconds.
      db.raw(
        `to_char(r.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_at`
      )
    )
}

function toDocument(r: Row) {
  const doc: Record<string, unknown> = {
    id: String(r.id),
    user_id: r.user_id,
    campaign_id: r.campaign_id,
    phone: r.phone_e164,
    status: r.status,
    created_at: ms(r.created_at),
    updated_at: ms(r.updated_at),
  }
  const optional = {
    campaign: r.campaign,
    channel_id: r.channel_id,
    device: r.device,
    name: r.name,
    message: r.message,
    template: r.template,
    error: r.error,
    sent_at: ms(r.sent_at),
    delivered_at: ms(r.delivered_at),
    read_at: ms(r.read_at),
  }
  for (const [key, value] of Object.entries(optional)) {
    if (value !== null && value !== undefined) doc[key] = value
  }
  return doc
}

function fromRow(r: Row): HistoryRow {
  return {
    id: String(r.id),
    campaignId: r.campaign_id,
    campaign: r.campaign,
    channelId: r.channel_id,
    device: r.device,
    phone: r.phone_e164,
    name: r.name,
    message: r.message,
    template: r.template,
    status: r.status,
    error: r.error,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
    sentAt: iso(r.sent_at),
    deliveredAt: iso(r.delivered_at),
    readAt: iso(r.read_at),
  }
}

function fromDocument(d: any): HistoryRow {
  return {
    id: d.id,
    campaignId: d.campaign_id,
    campaign: d.campaign ?? null,
    channelId: d.channel_id ?? null,
    device: d.device ?? null,
    phone: d.phone,
    name: d.name ?? null,
    message: d.message ?? null,
    template: d.template ?? null,
    status: d.status,
    error: d.error ?? null,
    createdAt: iso(d.created_at)!,
    updatedAt: iso(d.updated_at)!,
    sentAt: iso(d.sent_at),
    deliveredAt: iso(d.delivered_at),
    readAt: iso(d.read_at),
  }
}

/** Day range of the filters as epoch ms [from, to), in the user's time zone. */
function range(filters: HistoryFilters) {
  const from = filters.from
    ? DateTime.fromISO(filters.from, { zone: filters.timezone }).startOf('day')
    : null
  const to = filters.to
    ? DateTime.fromISO(filters.to, { zone: filters.timezone }).plus({ days: 1 }).startOf('day')
    : null
  return {
    from: from?.isValid ? from.toMillis() : null,
    to: to?.isValid ? to.toMillis() : null,
  }
}

/** Backtick-quote a value for a Typesense filter. */
const quote = (v: string) => `\`${v.replace(/`/g, '')}\``

export default class MessageSearch {
  // --- indexing ------------------------------------------------------------------

  /** Push rows changed since the cursor to Typesense. Returns how many were sent. */
  static async sync() {
    if (!typesense.enabled) return 0
    if (!(await redis.set(LOCK_KEY, '1', 'PX', LOCK_MS, 'NX'))) return 0
    let total = 0
    try {
      await typesense.ensureCollection(SCHEMA)
      const settledBefore = new Date(Date.now() - SETTLE_MS)
      for (let i = 0; i < MAX_BATCHES; i++) {
        const cursor = await redis.get(CURSOR_KEY)
        const [cursorAt, cursorId] = cursor ? cursor.split('|') : ['1970-01-01T00:00:00Z', '0']
        const rows: Row[] = await rowsQuery()
          .whereRaw('(r.updated_at, r.id) > (?::timestamptz, ?::bigint)', [cursorAt, cursorId])
          .where('r.updated_at', '<=', settledBefore)
          .orderBy([
            { column: 'r.updated_at', order: 'asc' },
            { column: 'r.id', order: 'asc' },
          ])
          .limit(BATCH)
        if (!rows.length) break
        await typesense.upsert(MESSAGES_COLLECTION, rows.map(toDocument))
        const last = rows[rows.length - 1]
        await redis.set(CURSOR_KEY, `${last.cursor_at}|${last.id}`)
        total += rows.length
        await redis.pexpire(LOCK_KEY, LOCK_MS)
        if (rows.length < BATCH) break
      }
    } finally {
      await redis.del(LOCK_KEY)
    }
    if (total) logger.debug({ total }, 'message search synced')
    return total
  }

  /** Drop and rebuild the whole collection from Postgres. */
  static async reindex(onProgress?: (count: number) => void) {
    if (!typesense.enabled) throw new Error('TYPESENSE_API_KEY is not set')
    await typesense.dropCollection(MESSAGES_COLLECTION)
    await redis.del(CURSOR_KEY)
    await redis.del(LOCK_KEY)
    let done = 0
    for (;;) {
      const count = await this.sync()
      done += count
      onProgress?.(done)
      if (!count) break
    }
    return done
  }

  /** Remove a deleted campaign's messages from the index. */
  static async removeCampaign(campaignId: string) {
    if (!typesense.enabled) return
    try {
      await typesense.deleteByFilter(MESSAGES_COLLECTION, `campaign_id:=${quote(campaignId)}`)
    } catch (error) {
      logger.warn({ campaignId, err: error }, 'could not remove campaign from search index')
    }
  }

  // --- search ----------------------------------------------------------------------

  /**
   * One page of history. Uses Typesense when it answers, else Postgres
   * (`engine` tells the page which one served it).
   */
  static async search(userId: string, filters: HistoryFilters, page: number, perPage: number) {
    if (await typesense.healthy()) {
      try {
        return await this.#searchTypesense(userId, filters, page, perPage)
      } catch (error) {
        logger.warn({ err: error }, 'typesense search failed, using postgres')
      }
    }
    return this.#searchPostgres(userId, filters, page, perPage)
  }

  static async #searchTypesense(
    userId: string,
    filters: HistoryFilters,
    page: number,
    perPage: number
  ) {
    const parts = [`user_id:=${quote(userId)}`]
    if (filters.status) parts.push(`status:=${quote(filters.status)}`)
    if (filters.campaignId) parts.push(`campaign_id:=${quote(filters.campaignId)}`)
    if (filters.channelId) parts.push(`channel_id:=${quote(filters.channelId)}`)
    const { from, to } = range(filters)
    if (from !== null) parts.push(`updated_at:>=${from}`)
    if (to !== null) parts.push(`updated_at:<${to}`)

    const q = filters.q?.trim() ?? ''
    const digits = q.replace(/\D/g, '')
    const phoneLike = digits.length >= 3 && digits.length >= q.replace(/[\s+()-]/g, '').length
    const res = await typesense.search(MESSAGES_COLLECTION, {
      q: q ? (phoneLike ? digits : q) : '*',
      query_by: phoneLike ? 'phone' : 'phone,name,message,campaign,template',
      ...(phoneLike ? { infix: 'always' } : {}),
      filter_by: parts.join(' && '),
      sort_by: q ? '_text_match:desc,updated_at:desc' : 'updated_at:desc',
      page,
      per_page: perPage,
      num_typos: phoneLike ? 0 : 1,
      prefix: 'true',
      facet_by: 'status',
      max_facet_values: 10,
    })
    const counts = Object.fromEntries(
      (res.facet_counts?.[0]?.counts ?? []).map((c) => [c.value, c.count])
    )
    return {
      engine: 'typesense' as const,
      data: res.hits.map((h) => fromDocument(h.document)),
      meta: {
        total: res.found,
        page,
        perPage,
        lastPage: Math.max(1, Math.ceil(res.found / perPage)),
      },
      counts: filters.status ? null : counts,
    }
  }

  static #filtered(userId: string, filters: HistoryFilters) {
    const query = rowsQuery().where('r.user_id', userId)
    if (filters.status) query.where('r.status', filters.status)
    if (filters.campaignId) query.where('r.campaign_id', filters.campaignId)
    if (filters.channelId) query.where('r.channel_id', filters.channelId)
    const { from, to } = range(filters)
    if (from !== null) query.where('r.updated_at', '>=', new Date(from))
    if (to !== null) query.where('r.updated_at', '<', new Date(to))
    const q = filters.q?.trim()
    if (q) {
      const digits = q.replace(/\D/g, '')
      query.where((w) => {
        w.whereILike('r.name', `%${q}%`).orWhereILike('r.message', `%${q}%`)
        if (digits.length >= 3) w.orWhere('r.phone_e164', 'like', `%${digits}%`)
      })
    }
    return query
  }

  static async #searchPostgres(
    userId: string,
    filters: HistoryFilters,
    page: number,
    perPage: number
  ) {
    const query = this.#filtered(userId, filters)
    const [rows, [{ total }]] = await Promise.all([
      query
        .clone()
        .orderBy([
          { column: 'r.updated_at', order: 'desc' },
          { column: 'r.id', order: 'desc' },
        ])
        .offset((page - 1) * perPage)
        .limit(perPage),
      db.from(query.clone().clearSelect().select('r.id').as('x')).count('* as total'),
    ])
    return {
      engine: 'postgres' as const,
      data: (rows as Row[]).map(fromRow),
      meta: {
        total: Number(total),
        page,
        perPage,
        lastPage: Math.max(1, Math.ceil(Number(total) / perPage)),
      },
      counts: null,
    }
  }

  /** Every matching row for export, newest first, in batches (keyset paging). */
  static async *exportRows(userId: string, filters: HistoryFilters, batch = 2000) {
    let after: { at: string; id: string | number } | null = null
    for (;;) {
      const query = this.#filtered(userId, filters)
      if (after) {
        query.whereRaw('(r.updated_at, r.id) < (?::timestamptz, ?::bigint)', [after.at, after.id])
      }
      const rows: Row[] = await query
        .orderBy([
          { column: 'r.updated_at', order: 'desc' },
          { column: 'r.id', order: 'desc' },
        ])
        .limit(batch)
      if (!rows.length) return
      for (const row of rows) yield fromRow(row)
      const last = rows[rows.length - 1]
      after = { at: last.cursor_at, id: last.id }
      if (rows.length < batch) return
    }
  }
}
