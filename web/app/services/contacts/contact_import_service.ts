import QuotaService from '#services/admin/quota_service'
import i18nManager from '@adonisjs/i18n/services/main'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import ContactImport, { type ContactImportSource } from '#models/contact_import'
import ContactService, { type UpsertRow } from '#services/contacts/contact_service'
import { parseLine } from '#services/contacts/line_parser'
import { normalizePhone } from '#services/contacts/phone'
import MinioService from '#services/storage/minio_service'
import rabbitmq from '#services/queue/rabbitmq'
import { QUEUES } from '#services/queue/queues'
import centrifugo from '#services/realtime/centrifugo_service'

const CHUNK = 1000
const MAX_INVALID_SAMPLES = 20
export const MAX_IMPORT_ROWS = 100_000

export type ImportJob = { importId: string }

export default class ContactImportService {
  /** Stores the raw text in MinIO and queues the import. */
  static async start(
    userId: string,
    input: {
      source: ContactImportSource
      content: Buffer
      fileName?: string | null
      groupId?: string | null
      defaultCountry?: string | null
    }
  ): Promise<ContactImport> {
    const [groupId] = await ContactService.ownGroupIds(userId, input.groupId ? [input.groupId] : [])
    const record = await ContactImport.create({
      userId,
      source: input.source,
      fileName: input.fileName ?? null,
      groupId: groupId ?? null,
      defaultCountry: input.defaultCountry?.toUpperCase() ?? null,
      status: 'pending',
      invalidSamples: [],
    })
    const key = `imports/${userId}/${record.id}.txt`
    await MinioService.putBuffer(key, input.content, 'text/plain; charset=utf-8')
    record.fileKey = key
    await record.save()

    try {
      await rabbitmq.publish(QUEUES.contactImport, { importId: record.id } satisfies ImportJob)
    } catch (error) {
      await this.fail(record, 'Queue unavailable')
      throw error
    }
    await this.publish(record)
    return record
  }

  /** Worker entry point. Safe to run again after a crash: upserts are idempotent. */
  static async run({ importId }: ImportJob) {
    const record = await ContactImport.find(importId)
    if (!record || record.isFinished) return

    try {
      const buffer = await MinioService.getBuffer(record.fileKey!)
      const text = buffer.toString('utf8')
      const lines = text.split(/\r?\n/)
      if (lines.length > MAX_IMPORT_ROWS + 1) {
        return await this.fail(record, `Too many rows (max ${MAX_IMPORT_ROWS})`)
      }

      record.merge({
        status: 'running',
        startedAt: DateTime.now(),
        totalRows: lines.filter((l) => l.trim()).length,
        processedRows: 0,
        createdCount: 0,
        existingCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
        invalidSamples: [],
      })
      await record.save()
      await this.publish(record)

      const seen = new Set<string>()
      const invalid: { line: number; value: string }[] = []
      let batch: UpsertRow[] = []

      // Admin quota: new contacts beyond it are not saved and the import stops.
      let room = await QuotaService.remaining(record.userId, 'contacts')
      let quotaHit = false
      const flush = async () => {
        if (!batch.length) return
        let rows = batch
        batch = []
        if (Number.isFinite(room)) {
          const knownRows = await db
            .from('contacts')
            .where('user_id', record.userId)
            .whereIn(
              'phone_e164',
              rows.map((r) => r.phoneE164)
            )
            .select('phone_e164')
          const known = new Set(knownRows.map((r) => r.phone_e164 as string))
          const fresh = rows.filter((r) => !known.has(r.phoneE164))
          if (fresh.length > room) {
            const allowed = new Set(fresh.slice(0, room).map((r) => r.phoneE164))
            rows = rows.filter((r) => known.has(r.phoneE164) || allowed.has(r.phoneE164))
            quotaHit = true
          }
          room -= Math.min(room, fresh.length)
        }
        await db.transaction(async (trx) => {
          const result = await ContactService.upsert(record.userId, rows, trx)
          if (record.groupId) await ContactService.addToGroups([record.groupId], result.ids, trx)
          record.createdCount += result.created
          record.existingCount += result.existing
        })
      }

      for (const [i, line] of lines.entries()) {
        if (quotaHit) break
        const parsed = parseLine(line)
        if (parsed === null) continue
        record.processedRows++

        const normalized =
          parsed === 'invalid'
            ? null
            : normalizePhone(parsed.phone, parsed.country ?? record.defaultCountry)
        if (!normalized) {
          record.invalidCount++
          if (invalid.length < MAX_INVALID_SAMPLES) {
            invalid.push({ line: i + 1, value: line.trim().slice(0, 80) })
          }
        } else if (seen.has(normalized.e164)) {
          record.duplicateCount++
        } else {
          seen.add(normalized.e164)
          batch.push({
            name: parsed === 'invalid' ? null : parsed.name,
            phoneE164: normalized.e164,
            country: normalized.country,
          })
        }

        if (batch.length >= CHUNK) {
          await flush()
          record.invalidSamples = invalid
          await record.save()
          await this.publish(record)
        }
      }
      await flush()

      if (quotaHit) {
        const { contacts } = await QuotaService.limitsFor(record.userId)
        return await this.fail(
          record,
          i18nManager
            .locale(i18nManager.defaultLocale)
            .t('messages.quota.contacts_import', { limit: contacts, created: record.createdCount })
        )
      }

      record.merge({
        status: 'completed',
        finishedAt: DateTime.now(),
        invalidSamples: invalid,
      })
      await record.save()
      await this.publish(record)
      await this.#dropFile(record)
    } catch (error) {
      logger.error({ err: error, importId }, 'contact import failed')
      await this.fail(record, (error as Error).message)
    }
  }

  static async fail(record: ContactImport, message: string) {
    record.merge({ status: 'failed', error: message.slice(0, 500), finishedAt: DateTime.now() })
    await record.save()
    await this.publish(record)
    await this.#dropFile(record)
  }

  static toJson(record: ContactImport) {
    return {
      id: record.id,
      source: record.source,
      fileName: record.fileName,
      groupId: record.groupId,
      status: record.status,
      totalRows: record.totalRows,
      processedRows: record.processedRows,
      createdCount: record.createdCount,
      existingCount: record.existingCount,
      duplicateCount: record.duplicateCount,
      invalidCount: record.invalidCount,
      invalidSamples: (record.invalidSamples ?? []) as { line: number; value: string }[],
      error: record.error,
      createdAt: record.createdAt?.toISO() ?? null,
      finishedAt: record.finishedAt?.toISO() ?? null,
    }
  }

  static async publish(record: ContactImport) {
    await centrifugo.publish(centrifugo.userChannel(record.userId), {
      type: 'contact_import.updated',
      import: this.toJson(record),
    })
  }

  static async #dropFile(record: ContactImport) {
    if (!record.fileKey) return
    await MinioService.deleteObject(record.fileKey).catch(() => {})
  }
}
