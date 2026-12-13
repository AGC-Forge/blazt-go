import { Client } from 'minio'
import env from '#start/env'

/**
 * MinIO (S3-compatible) clients.
 *
 * A presigned URL is signed for one host, so we keep one client per audience:
 * - `minioClient`   talks to MinIO from this process (MINIO_SERVER_URL).
 * - `minioInternal` signs URLs that WAHA fetches from inside docker (MINIO_INTERNAL_URL).
 * - `minioPublic`   signs URLs the browser uses for upload/preview (MINIO_PUBLIC_URL).
 *
 * Signing is offline because the region is set, so the internal/public clients
 * never need to reach their host from here.
 */
function makeClient(url: string) {
  const parsed = new URL(url)
  const useSSL = parsed.protocol === 'https:'
  return new Client({
    endPoint: parsed.hostname,
    port: Number(parsed.port) || (useSSL ? 443 : 80),
    useSSL,
    accessKey: env.get('MINIO_ACCESS_KEY'),
    secretKey: env.get('MINIO_SECRET_KEY'),
    region: env.get('MINIO_REGION'),
    pathStyle: true,
  })
}

const serverUrl = env.get('MINIO_SERVER_URL')

export const minioClient = makeClient(serverUrl)
export const minioInternal = makeClient(env.get('MINIO_INTERNAL_URL') ?? 'http://minio:9000')
export const minioPublic = makeClient(env.get('MINIO_PUBLIC_URL') ?? serverUrl)

/** Bucket for app media (templates, imports). WAHA keeps its own bucket. */
export const MINIO_BUCKET = env.get('MINIO_BUCKET')
