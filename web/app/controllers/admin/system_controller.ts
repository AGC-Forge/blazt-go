import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import { minioClient, MINIO_BUCKET } from '#config/minio'
import rabbitmq from '#services/queue/rabbitmq'
import centrifugo from '#services/realtime/centrifugo_service'
import typesense from '#services/search/typesense'
import { MESSAGES_COLLECTION } from '#services/search/message_search'
import wahaClient from '#services/waha/waha_client'

type Check = { name: string; ok: boolean; ms: number; detail: string | null; error: string | null }

/** Runs one probe with a time limit; never throws. */
async function probe(
  name: string,
  run: () => Promise<string | null>,
  timeoutMs = 4000
): Promise<Check> {
  const started = performance.now()
  try {
    const detail = await Promise.race([
      run(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ])
    return { name, ok: true, ms: Math.round(performance.now() - started), detail, error: null }
  } catch (error) {
    return {
      name,
      ok: false,
      ms: Math.round(performance.now() - started),
      detail: null,
      error: (error as Error).message.slice(0, 200),
    }
  }
}

export default class SystemController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/admin/system/index', {})
  }

  async status() {
    let queues: Awaited<ReturnType<typeof rabbitmq.queueStats>> = []
    const checks = await Promise.all([
      probe('postgres', async () => {
        const res = await db.rawQuery(
          'select version() as v, pg_size_pretty(pg_database_size(current_database())) as size'
        )
        const row = res.rows[0]
        return `${String(row.v).split(' ').slice(0, 2).join(' ')} · ${row.size}`
      }),
      probe('redis', async () => {
        await redis.ping()
        const info = await redis.info('memory')
        return info.match(/used_memory_human:(\S+)/)?.[1] ?? null
      }),
      probe('rabbitmq', async () => {
        await rabbitmq.ready()
        queues = await rabbitmq.queueStats()
        const waiting = queues.reduce((n, q) => n + q.messages, 0)
        return `${waiting} waiting`
      }),
      probe('waha', async () => {
        const v: any = await wahaClient.getVersion()
        return [v?.version, v?.engine, v?.tier].filter(Boolean).join(' · ') || null
      }),
      probe('minio', async () => {
        const exists = await minioClient.bucketExists(MINIO_BUCKET)
        return exists ? `bucket ${MINIO_BUCKET}` : `bucket ${MINIO_BUCKET} missing`
      }),
      probe('typesense', async () => {
        if (!typesense.enabled) throw new Error('TYPESENSE_API_KEY not set')
        if (!(await typesense.healthy())) throw new Error('unhealthy')
        try {
          const c = await typesense.request('GET', `/collections/${MESSAGES_COLLECTION}`)
          return `${Number(c.num_documents ?? 0).toLocaleString()} messages indexed`
        } catch {
          return 'no index yet'
        }
      }),
      probe('centrifugo', async () => {
        const info = await centrifugo.info()
        return `v${info.version} · ${info.clients} clients`
      }),
      probe('scheduler', async () => {
        const at = Number(await redis.get('scheduler:heartbeat'))
        if (!at) throw new Error('no heartbeat')
        const ago = Math.round((Date.now() - at) / 1000)
        if (ago > 30) throw new Error(`last seen ${ago}s ago`)
        return `seen ${ago}s ago`
      }),
    ])

    const [campaigns] = await db
      .from('campaigns')
      .select(
        db.raw(`count(*) filter (where status = 'running')::int as running`),
        db.raw(`count(*) filter (where status = 'paused')::int as paused`)
      )
    const [sending] = await db
      .from('campaign_recipients')
      .where('status', 'sending')
      .count('* as n')

    return {
      checkedAt: new Date().toISOString(),
      checks,
      queues,
      campaigns: { running: Number(campaigns.running), paused: Number(campaigns.paused) },
      sending: Number(sending.n),
      process: {
        uptime: Math.round(process.uptime()),
        memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        node: process.version,
      },
    }
  }
}
