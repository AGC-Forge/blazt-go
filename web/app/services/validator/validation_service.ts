import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import logger from '@adonisjs/core/services/logger'
import Channel from '#models/channel'
import ValidationRun, { type ValidationScope } from '#models/validation_run'
import ContactService, { type UpsertRow } from '#services/contacts/contact_service'
import { parseLine } from '#services/contacts/line_parser'
import { normalizePhone } from '#services/contacts/phone'
import rabbitmq from '#services/queue/rabbitmq'
import { QUEUES } from '#services/queue/queues'
import centrifugo from '#services/realtime/centrifugo_service'
import wahaClient, { WahaError } from '#services/waha/waha_client'

/** A failure the user can act on; `code` maps to `messages.validator.errors.<code>`. */
export class ValidationError extends Error {
  constructor(public code: string) {
    super(code)
    this.name = 'ValidationError'
  }
}

export type ValidationJob = { runId: string }

/** Pause presets between two checks on one device (ms). */
export const SPEEDS = { safe: 3000, normal: 1500, fast: 700 } as const
export type Speed = keyof typeof SPEEDS

/** One queue message handles at most this many numbers or this long, then re-queues itself. */
const BATCH_SIZE = 100
const BATCH_MS = 60_000
const LOCK_MS = 120_000
/** This many failed checks in a row pauses the run (device likely in trouble). */
const MAX_CONSECUTIVE_ERRORS = 5
const MAX_MANUAL_NUMBERS = 50_000
const RESULT_RETENTION_DAYS = 7

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default class ValidationService {
  // --- start ------------------------------------------------------------------

  /** A connected WAHA device of the user, or throws. */
  static async device(userId: string, channelId: string) {
    const channel = await Channel.query()
      .where('user_id', userId)
      .where('id', channelId)
      .whereNull('deleted_at')
      .first()
    if (!channel) throw new ValidationError('device_required')
    if (!channel.isWaha) throw new ValidationError('device_not_waha')
    if (!channel.isConnected || !channel.wahaSessionName) {
      throw new ValidationError('device_offline')
    }
    return channel
  }

  /** How many saved contacts a database-mode run would check. */
  static async estimate(userId: string, scope: ValidationScope) {
    const [row] = await this.#scopeQuery(userId, scope).count('* as total')
    return Number(row.total)
  }

  static async startDatabase(
    userId: string,
    input: { channelId: string; speed: Speed; groupId?: string | null; statuses: string[] }
  ) {
    const channel = await this.device(userId, input.channelId)
    const [groupId] = await ContactService.ownGroupIds(userId, input.groupId ? [input.groupId] : [])
    if (input.groupId && !groupId) throw new ValidationError('group_not_found')
    const scope: ValidationScope = { groupId: groupId ?? null, statuses: input.statuses }

    return this.#create(userId, channel, 'database', input.speed, scope, 0, async (run, trx) => {
      const sub = this.#scopeQuery(userId, scope, trx).select(
        db.raw('?::uuid', [run.id]),
        'c.id',
        'c.phone_e164'
      )
      const { sql, bindings } = sub.toSQL()
      await trx.rawQuery(
        `insert into validation_results (run_id, contact_id, phone_e164) ${sql}
         on conflict (run_id, phone_e164) do nothing`,
        bindings as any[]
      )
    })
  }

  static async startManual(
    userId: string,
    input: { channelId: string; speed: Speed; text: string; defaultCountry?: string | null }
  ) {
    const channel = await this.device(userId, input.channelId)
    const numbers = new Set<string>()
    let invalid = 0
    for (const line of input.text.split(/\r?\n/)) {
      const parsed = parseLine(line)
      if (parsed === null) continue
      const normalized =
        parsed === 'invalid'
          ? null
          : normalizePhone(parsed.phone, parsed.country ?? input.defaultCountry)
      if (normalized) numbers.add(normalized.e164)
      else invalid++
    }
    if (numbers.size > MAX_MANUAL_NUMBERS) throw new ValidationError('too_many')

    const phones = [...numbers]
    return this.#create(userId, channel, 'manual', input.speed, {}, invalid, async (run, trx) => {
      for (let i = 0; i < phones.length; i += 5000) {
        await trx.rawQuery(
          `insert into validation_results (run_id, phone_e164)
           select ?, unnest(?::text[])
           on conflict (run_id, phone_e164) do nothing`,
          [run.id, phones.slice(i, i + 5000)]
        )
      }
      // Link numbers that are already saved contacts, so their status updates too.
      await trx.rawQuery(
        `update validation_results r set contact_id = c.id
         from contacts c
         where r.run_id = ? and c.user_id = ? and c.phone_e164 = r.phone_e164`,
        [run.id, userId]
      )
    })
  }

  static async #create(
    userId: string,
    channel: Channel,
    mode: 'database' | 'manual',
    speed: Speed,
    scope: ValidationScope,
    invalid: number,
    fill: (run: ValidationRun, trx: any) => Promise<void>
  ) {
    const run = await db.transaction(async (trx) => {
      const record = new ValidationRun()
      record.useTransaction(trx)
      record.fill({
        userId,
        channelId: channel.id,
        mode,
        status: 'pending',
        scope,
        delayMs: SPEEDS[speed] ?? SPEEDS.normal,
        invalidCount: invalid,
      })
      await record.save()
      await fill(record, trx)
      const [row] = await trx
        .from('validation_results')
        .where('run_id', record.id)
        .count('* as total')
      record.total = Number(row.total)
      if (!record.total) throw new ValidationError('nothing_to_check')
      await record.save()
      return record
    })
    // Load the columns the database filled in (processed, counters, created_at).
    await run.refresh()
    await this.#enqueue(run)
    await this.publish(run)
    return run
  }

  static #scopeQuery(userId: string, scope: ValidationScope, client: any = db) {
    const query = client.from('contacts as c').where('c.user_id', userId)
    if (scope.statuses?.length) query.whereIn('c.wa_status', scope.statuses)
    if (scope.groupId) {
      query.whereExists((sub: any) =>
        sub
          .from('contact_group_members as m')
          .whereColumn('m.contact_id', 'c.id')
          .where('m.group_id', scope.groupId!)
      )
    }
    return query
  }

  // --- controls ---------------------------------------------------------------

  static async cancel(run: ValidationRun) {
    if (run.isFinished) return run
    run.merge({ status: 'cancelled', finishedAt: DateTime.now() })
    await run.save()
    await this.publish(run)
    return run
  }

  /** Continues a paused or failed run, on the same or another connected device. */
  static async resume(run: ValidationRun, channelId?: string | null) {
    if (!['paused', 'failed'].includes(run.status)) return run
    const channel = await this.device(run.userId, channelId ?? run.channelId ?? '')
    run.merge({ channelId: channel.id, status: 'pending', error: null, finishedAt: null })
    await run.save()
    await this.#enqueue(run)
    await this.publish(run)
    return run
  }

  /** Saves the active numbers of a run as contacts (optionally into a group). */
  static async saveActive(run: ValidationRun, groupId?: string | null) {
    const groupIds = await ContactService.ownGroupIds(run.userId, groupId ? [groupId] : [])
    let created = 0
    let lastId = 0
    for (;;) {
      const rows = await db
        .from('validation_results')
        .where('run_id', run.id)
        .where('status', 'active')
        .where('id', '>', lastId)
        .orderBy('id')
        .limit(1000)
        .select('id', 'phone_e164')
      if (!rows.length) break
      lastId = Number(rows[rows.length - 1].id)
      const upserts: UpsertRow[] = rows.map((r) => ({
        name: null,
        phoneE164: r.phone_e164,
        country: normalizePhone(r.phone_e164)?.country ?? null,
      }))
      await db.transaction(async (trx) => {
        const result = await ContactService.upsert(run.userId, upserts, trx)
        await ContactService.addToGroups(groupIds, result.ids, trx)
        // Fresh contacts were just checked: mark them active.
        await trx
          .from('contacts')
          .whereIn('id', result.ids)
          .update({ wa_status: 'active', checked_at: new Date(), updated_at: new Date() })
        created += result.created
      })
    }
    return { created }
  }

  // --- worker -----------------------------------------------------------------

  /** Processes one batch, then re-queues itself while numbers remain. */
  static async run({ runId }: ValidationJob) {
    const run = await ValidationRun.find(runId)
    if (!run || !run.isActive) return

    const channel = run.channelId ? await Channel.find(run.channelId) : null
    if (!channel || channel.deletedAt || !channel.wahaSessionName) {
      return this.#halt(run, 'failed', 'device_required')
    }
    if (!channel.isConnected) return this.#halt(run, 'paused', 'device_offline')

    // One run at a time per device: WhatsApp rate-limits lookups per account.
    const lockKey = `validator:device:${channel.id}`
    const locked = await redis.set(lockKey, run.id, 'PX', LOCK_MS, 'NX')
    if (!locked) {
      if ((await redis.get(lockKey)) !== run.id) {
        // Another run is using this device: try again shortly.
        await sleep(3000)
        return this.#enqueue(run)
      }
      await redis.pexpire(lockKey, LOCK_MS)
    }

    try {
      if (run.status === 'pending') {
        // Conditional, so a cancel that lands meanwhile is not overwritten.
        const started = await this.#transition(run, ['pending'], 'running', {
          started_at: run.startedAt?.toJSDate() ?? new Date(),
        })
        if (!started) return
      }
      const more = await this.#batch(run, channel)
      if (more && run.status === 'running') return await this.#enqueue(run)
      if (run.status === 'running') {
        await this.#transition(run, ['running'], 'completed', { finished_at: new Date() })
      }
    } finally {
      if ((await redis.get(lockKey)) === run.id) await redis.del(lockKey)
    }
  }

  /** Returns true when pending numbers remain. */
  static async #batch(run: ValidationRun, channel: Channel): Promise<boolean> {
    const rows = await db
      .from('validation_results')
      .where('run_id', run.id)
      .where('status', 'pending')
      .orderBy('id')
      .limit(BATCH_SIZE)
      .select('id', 'phone_e164')
    if (!rows.length) return false

    const started = Date.now()
    let consecutiveErrors = 0
    for (const [index, row] of rows.entries()) {
      // The user may cancel while a batch runs.
      const fresh = await db.from('validation_runs').where('id', run.id).select('status').first()
      if (!fresh || fresh.status !== 'running') {
        run.status = fresh?.status ?? 'cancelled'
        return false
      }

      const outcome = await this.#check(channel.wahaSessionName!, row.phone_e164)
      if (outcome === 'offline') {
        await this.#halt(run, 'paused', 'device_offline')
        return false
      }

      const now = new Date()
      if (outcome === 'error') {
        consecutiveErrors++
        run.errorCount++
        await db
          .from('validation_results')
          .where('id', row.id)
          .update({ status: 'error', error: 'check_failed', checked_at: now })
      } else {
        consecutiveErrors = 0
        if (outcome === 'active') run.activeCount++
        else run.inactiveCount++
        await db
          .from('validation_results')
          .where('id', row.id)
          .update({ status: outcome, checked_at: now })
        await db
          .from('contacts')
          .where('user_id', run.userId)
          .where('phone_e164', row.phone_e164)
          .update({ wa_status: outcome, checked_at: now, updated_at: now })
      }
      run.processed++

      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        await this.#halt(run, 'paused', 'too_many_errors')
        return false
      }
      if (run.processed % 10 === 0 || index === rows.length - 1) {
        await run.save()
        await this.publish(run)
      }
      if (Date.now() - started > BATCH_MS) break
      if (index < rows.length - 1) await sleep(this.#jitter(run.delayMs))
    }
    await run.save()
    await this.publish(run)

    const [left] = await db
      .from('validation_results')
      .where('run_id', run.id)
      .where('status', 'pending')
      .count('* as total')
    return Number(left.total) > 0
  }

  static async #check(
    session: string,
    phone: string
  ): Promise<'active' | 'inactive' | 'error' | 'offline'> {
    try {
      const res = await wahaClient.checkRegisteredNumber(session, phone.replace(/^\+/, ''))
      const exists = res?.numberExists ?? res?.exists
      if (typeof exists !== 'boolean') return 'error'
      return exists ? 'active' : 'inactive'
    } catch (error) {
      // 422: the session is not WORKING (logged out, restarting). 404: session gone.
      if (error instanceof WahaError && [404, 422].includes(error.status)) return 'offline'
      logger.warn({ err: error, session }, 'WAHA check-exists failed')
      return 'error'
    }
  }

  static async #halt(run: ValidationRun, status: 'paused' | 'failed', code: string) {
    await run.save() // keep counters from the batch so far
    await this.#transition(run, ['pending', 'running'], status, {
      error: code,
      ...(status === 'failed' ? { finished_at: new Date() } : {}),
    })
  }

  /** Moves the run to `to` only if it is still in one of `from`; publishes on success. */
  static async #transition(
    run: ValidationRun,
    from: string[],
    to: string,
    extra: Record<string, unknown> = {}
  ) {
    const [row] = await db
      .from('validation_runs')
      .where('id', run.id)
      .whereIn('status', from)
      .update({ status: to, updated_at: new Date(), ...extra })
      .returning('id')
    await run.refresh()
    if (row) await this.publish(run)
    return Boolean(row)
  }

  static #jitter(ms: number) {
    return Math.round(ms * (0.7 + Math.random() * 0.6))
  }

  static async #enqueue(run: ValidationRun) {
    await rabbitmq.publish(QUEUES.contactValidate, { runId: run.id } satisfies ValidationJob)
  }

  // --- output -----------------------------------------------------------------

  static toJson(run: ValidationRun) {
    return {
      id: run.id,
      mode: run.mode,
      status: run.status,
      channelId: run.channelId,
      scope: run.scope ?? {},
      delayMs: run.delayMs,
      total: run.total,
      processed: run.processed,
      activeCount: run.activeCount,
      inactiveCount: run.inactiveCount,
      errorCount: run.errorCount,
      invalidCount: run.invalidCount,
      error: run.error,
      createdAt: run.createdAt?.toISO() ?? null,
      startedAt: run.startedAt?.toISO() ?? null,
      finishedAt: run.finishedAt?.toISO() ?? null,
    }
  }

  static async publish(run: ValidationRun) {
    await centrifugo.publish(centrifugo.userChannel(run.userId), {
      type: 'validation.updated',
      run: this.toJson(run),
    })
  }

  /** Deletes runs (and their results) finished more than 7 days ago. */
  static async cleanup() {
    const { default: AppSettingsService } = await import('#services/admin/app_settings')
    const { validationRetentionDays } = await AppSettingsService.get()
    const days = validationRetentionDays || RESULT_RETENTION_DAYS
    const cutoff = DateTime.now().minus({ days }).toSQL()
    const deleted = await db
      .from('validation_runs')
      .whereIn('status', ['completed', 'cancelled', 'failed'])
      .where('finished_at', '<', cutoff)
      .delete()
    return Array.isArray(deleted) ? deleted.length : Number(deleted)
  }
}
