import { randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { MINIO_BUCKET } from '#config/minio'
import MediaFile from '#models/media_file'
import MinioService from '#services/storage/minio_service'
import rabbitmq from '#services/queue/rabbitmq'
import { QUEUES } from '#services/queue/queues'
import type { MediaKind } from '#services/storage/media_helpers'

export class MediaError extends Error {
  constructor(public code: string) {
    super(code)
    this.name = 'MediaError'
  }
}

/** What a template may carry (WhatsApp limits: 16 MB video/image is plenty, docs up to 100 MB). */
export const MEDIA_RULES: Record<string, { kind: MediaKind; ext: string; maxBytes: number }> = {
  'image/jpeg': { kind: 'image', ext: 'jpg', maxBytes: 5 * 1024 * 1024 },
  'image/png': { kind: 'image', ext: 'png', maxBytes: 5 * 1024 * 1024 },
  'image/webp': { kind: 'image', ext: 'webp', maxBytes: 5 * 1024 * 1024 },
  'video/mp4': { kind: 'video', ext: 'mp4', maxBytes: 16 * 1024 * 1024 },
  'application/pdf': { kind: 'document', ext: 'pdf', maxBytes: 16 * 1024 * 1024 },
}
export const MEDIA_MIMES = Object.keys(MEDIA_RULES)

/** An upload URL never used for this long is swept. */
const PENDING_TTL_HOURS = 24
/** A file stuck in "deleting" (failed cleanup) is retried after this long. */
const DELETING_RETRY_MINUTES = 30

export type MediaCleanupJob = { mediaFileId: string }

export default class MediaService {
  /** Step 1: record the file and hand back a URL the browser PUTs the bytes to. */
  static async createUpload(userId: string, input: { name: string; mime: string; size: number }) {
    const rule = MEDIA_RULES[input.mime]
    if (!rule) throw new MediaError('unsupported_type')
    if (input.size <= 0 || input.size > rule.maxBytes) throw new MediaError('too_large')

    const media = await MediaFile.create({
      userId,
      bucket: MINIO_BUCKET,
      objectKey: `${userId}/${randomUUID()}.${rule.ext}`,
      kind: rule.kind,
      mime: input.mime,
      size: input.size,
      originalName: input.name.slice(0, 255),
      status: 'pending',
    })
    await MinioService.ensureBucket()
    const uploadUrl = await MinioService.presignedUploadUrl(media.objectKey)
    return { media, uploadUrl }
  }

  /** Step 2: confirm the object landed and matches what was announced. */
  static async completeUpload(media: MediaFile) {
    if (media.status === 'ready') return media
    if (media.status !== 'pending') throw new MediaError('not_found')
    const stat = await MinioService.stat(media.objectKey)
    if (!stat) throw new MediaError('upload_missing')
    const rule = MEDIA_RULES[media.mime]
    if (stat.size > rule.maxBytes || stat.size !== Number(media.size)) {
      await this.discard(media)
      throw new MediaError('upload_mismatch')
    }
    media.status = 'ready'
    await media.save()
    return media
  }

  /** Owned, uploaded media for a template, or throws. */
  static async findReady(userId: string, id: string | null | undefined) {
    if (!id) return null
    const media = await MediaFile.query()
      .where('id', id)
      .where('user_id', userId)
      .where('status', 'ready')
      .first()
    if (!media) throw new MediaError('not_found')
    return media
  }

  /** Queues deletion of files no template uses any more (call after the DB commit). */
  static async release(ids: (string | null | undefined)[]) {
    for (const id of new Set(ids.filter(Boolean) as string[])) {
      await db
        .from('media_files')
        .where('id', id)
        .update({ status: 'deleting', updated_at: new Date() })
      await rabbitmq
        .publish(QUEUES.mediaCleanup, { mediaFileId: id } satisfies MediaCleanupJob)
        .catch((error) =>
          logger.warn({ err: error, id }, 'media cleanup not queued; sweeper retries')
        )
    }
  }

  /** Worker: deletes the object and its row, unless a template took the file back. */
  static async cleanup({ mediaFileId }: MediaCleanupJob) {
    const media = await MediaFile.find(mediaFileId)
    if (!media || media.status !== 'deleting') return
    if (await this.isReferenced(media.id)) {
      media.status = 'ready'
      await media.save()
      return
    }
    await MinioService.deleteObject(media.objectKey) // throws → job retried, then sweeper
    await media.delete()
  }

  static async isReferenced(mediaFileId: string) {
    const row = await db
      .from('message_templates')
      .where('media_file_id', mediaFileId)
      .select('id')
      .first()
    return Boolean(row)
  }

  static async discard(media: MediaFile) {
    await MinioService.deleteObject(media.objectKey).catch(() => {})
    await media.delete()
  }

  /** Scheduler: abandoned uploads and failed deletions go (back) to the cleanup queue. */
  static async sweep() {
    const abandoned = await db
      .from('media_files')
      .where('status', 'pending')
      .where('created_at', '<', DateTime.now().minus({ hours: PENDING_TTL_HOURS }).toJSDate())
      .whereNotExists((q) =>
        q.from('message_templates').whereColumn('media_file_id', 'media_files.id')
      )
      .limit(500)
      .select('id')
    const stuck = await db
      .from('media_files')
      .where('status', 'deleting')
      .where(
        'updated_at',
        '<',
        DateTime.now().minus({ minutes: DELETING_RETRY_MINUTES }).toJSDate()
      )
      .limit(500)
      .select('id')
    await this.release([...abandoned, ...stuck].map((r) => r.id))
    return abandoned.length + stuck.length
  }

  static async toJson(media: MediaFile | null | undefined) {
    if (!media) return null
    return {
      id: media.id,
      kind: media.kind,
      mime: media.mime,
      size: Number(media.size),
      name: media.originalName,
      url: await MinioService.presignedGetUrl(media.objectKey, 60 * 60),
    }
  }
}
