import { minioClient, minioInternal, minioPublic, MINIO_BUCKET } from '#config/minio'

const PRESIGN_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days (S3 max)
const UPLOAD_TTL_SECONDS = 15 * 60

let bucketReady: Promise<void> | null = null

/** Thin helper over the MinIO clients for the media pipeline. */
export default class MinioService {
  /** Creates the app bucket on first use (once per process). */
  static ensureBucket(): Promise<void> {
    bucketReady ??= (async () => {
      const exists = await minioClient.bucketExists(MINIO_BUCKET).catch(() => false)
      if (!exists) await minioClient.makeBucket(MINIO_BUCKET, '')
    })().catch((error) => {
      bucketReady = null
      throw error
    })
    return bucketReady
  }

  static async putBuffer(key: string, buffer: Buffer, contentType: string): Promise<string> {
    await this.ensureBucket()
    await minioClient.putObject(MINIO_BUCKET, key, buffer, buffer.length, {
      'Content-Type': contentType,
    })
    return key
  }

  static async getBuffer(key: string): Promise<Buffer> {
    const stream = await minioClient.getObject(MINIO_BUCKET, key)
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(chunk as Buffer)
    return Buffer.concat(chunks)
  }

  /** URL the browser uploads to directly (PUT). */
  static presignedUploadUrl(key: string, ttl = UPLOAD_TTL_SECONDS): Promise<string> {
    return minioPublic.presignedPutObject(MINIO_BUCKET, key, ttl)
  }

  /** URL the browser uses to preview/download. */
  static presignedGetUrl(key: string, ttl = PRESIGN_TTL_SECONDS): Promise<string> {
    return minioPublic.presignedGetObject(MINIO_BUCKET, key, ttl)
  }

  /** URL WAHA (inside docker) fetches media from when sending. */
  static presignedInternalUrl(key: string, ttl = PRESIGN_TTL_SECONDS): Promise<string> {
    return minioInternal.presignedGetObject(MINIO_BUCKET, key, ttl)
  }

  static async deleteObject(key: string): Promise<void> {
    await minioClient.removeObject(MINIO_BUCKET, key)
  }

  /** Size and type of an object, or null when it does not exist. */
  static async stat(key: string): Promise<{ size: number; contentType: string | null } | null> {
    try {
      const stat = await minioClient.statObject(MINIO_BUCKET, key)
      return { size: stat.size, contentType: stat.metaData?.['content-type'] ?? null }
    } catch {
      return null
    }
  }

  static async objectExists(key: string): Promise<boolean> {
    try {
      await minioClient.statObject(MINIO_BUCKET, key)
      return true
    } catch {
      return false
    }
  }
}
