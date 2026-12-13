import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import { DateTime } from 'luxon'
import AppSettingsService, { QUOTA_KEYS, type Quota } from '#services/admin/app_settings'

export type QuotaKey = keyof Quota

export class QuotaError extends Error {
  constructor(
    public key: QuotaKey,
    public limit: number
  ) {
    super(`quota_${key}`)
  }
}

type Owner = { id: string; quota?: Partial<Quota> | null; isAdmin?: boolean }

/** Per-user limits: the user's own override, else the global default. 0 = unlimited. */
export default class QuotaService {
  static async limits(owner: Owner): Promise<Quota> {
    const { quota } = await AppSettingsService.get()
    const own = owner.quota ?? {}
    return Object.fromEntries(
      QUOTA_KEYS.map((key) => [key, typeof own[key] === 'number' ? own[key] : quota[key]])
    ) as Quota
  }

  /** Limits of a user loaded by id (workers only know the id). */
  static async limitsFor(userId: string): Promise<Quota & { unlimited: boolean }> {
    const row = await db
      .from('users as u')
      .leftJoin('roles as r', 'r.id', 'u.role_id')
      .where('u.id', userId)
      .select('u.quota', 'r.name as role')
      .first()
    const limits = await this.limits({ id: userId, quota: row?.quota ?? null })
    return { ...limits, unlimited: row?.role === 'admin' }
  }

  static async usage(userId: string, timezone = 'UTC') {
    const [devices, contacts, campaigns] = await Promise.all([
      db.from('channels').where('user_id', userId).whereNull('deleted_at').count('* as n').first(),
      db.from('contacts').where('user_id', userId).count('* as n').first(),
      db
        .from('campaigns')
        .where('user_id', userId)
        .whereIn('status', ['running', 'paused'])
        .count('* as n')
        .first(),
    ])
    return {
      devices: Number(devices?.n ?? 0),
      contacts: Number(contacts?.n ?? 0),
      activeCampaigns: Number(campaigns?.n ?? 0),
      messagesPerDay: Number((await redis.get(this.dayKey(userId, timezone))) ?? 0),
    } satisfies Quota
  }

  /**
   * Throws QuotaError when adding `adding` more of `key` would go over the limit.
   * Admins are not limited.
   */
  static async assert(owner: Owner, key: Exclude<QuotaKey, 'messagesPerDay'>, adding = 1) {
    if (owner.isAdmin) return
    const limits = await this.limits(owner)
    const limit = limits[key]
    if (!limit) return
    const usage = await this.usage(owner.id)
    if (usage[key] + adding > limit) throw new QuotaError(key, limit)
  }

  /** Room left for `key` (Infinity when unlimited). */
  static async remaining(userId: string, key: Exclude<QuotaKey, 'messagesPerDay'>) {
    const limits = await this.limitsFor(userId)
    if (limits.unlimited || !limits[key]) return Number.POSITIVE_INFINITY
    const usage = await this.usage(userId)
    return Math.max(0, limits[key] - usage[key])
  }

  /** Redis counter of messages a user sent today (all devices, user's time zone). */
  static dayKey(userId: string, timezone: string, now = DateTime.now()) {
    return `quota:sent:${userId}:${now.setZone(timezone).toISODate()}`
  }
}
