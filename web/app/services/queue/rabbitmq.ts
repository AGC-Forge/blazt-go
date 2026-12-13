import amqp, { type Channel, type ChannelModel, type ConsumeMessage } from 'amqplib'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import {
  ALL_QUEUES,
  DEAD_LETTER_EXCHANGE,
  JOBS_EXCHANGE,
  deadLetterQueue,
  type QueueName,
} from '#services/queue/queues'

export type JobHandler<T = any> = (payload: T, message: ConsumeMessage) => Promise<void>

type Consumer = { queue: QueueName; handler: JobHandler; prefetch: number }

/** Thrown by a handler to send a job straight to its dead-letter queue. */
export class PermanentJobError extends Error {}

/**
 * Small RabbitMQ client shared by web (publish) and workers (consume).
 * Reconnects with backoff and re-registers consumers after a broker restart.
 */
class RabbitMQ {
  #connection: ChannelModel | null = null
  #publishChannel: Channel | null = null
  #connecting: Promise<void> | null = null
  #consumers: Consumer[] = []
  #closing = false

  #url() {
    const user = encodeURIComponent(env.get('RABBITMQ_USER'))
    const pass = encodeURIComponent(env.get('RABBITMQ_PASSWORD'))
    const vhost = encodeURIComponent(env.get('RABBITMQ_VHOST'))
    return `amqp://${user}:${pass}@${env.get('RABBITMQ_HOST')}:${env.get('RABBITMQ_PORT')}/${vhost}`
  }

  async #connect(): Promise<void> {
    let attempt = 0
    while (!this.#closing) {
      try {
        const connection = await amqp.connect(`${this.#url()}?heartbeat=30`)
        connection.on('error', (error) => logger.error({ err: error }, 'rabbitmq connection error'))
        connection.on('close', () => this.#onClose())
        this.#connection = connection
        this.#publishChannel = await connection.createChannel()
        await this.#assertTopology(this.#publishChannel)
        for (const consumer of this.#consumers) await this.#startConsumer(consumer)
        logger.info('rabbitmq connected')
        return
      } catch (error) {
        attempt++
        const delay = Math.min(30_000, 500 * 2 ** attempt)
        logger.warn({ err: error, attempt, delay }, 'rabbitmq connect failed, retrying')
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  #onClose() {
    this.#connection = null
    this.#publishChannel = null
    if (this.#closing) return
    logger.warn('rabbitmq connection closed, reconnecting')
    this.#connecting = this.#connect()
  }

  async #assertTopology(channel: Channel) {
    await channel.assertExchange(JOBS_EXCHANGE, 'direct', { durable: true })
    await channel.assertExchange(DEAD_LETTER_EXCHANGE, 'direct', { durable: true })
    for (const queue of ALL_QUEUES) {
      await channel.assertQueue(queue, {
        durable: true,
        deadLetterExchange: DEAD_LETTER_EXCHANGE,
        deadLetterRoutingKey: queue,
      })
      await channel.bindQueue(queue, JOBS_EXCHANGE, queue)
      await channel.assertQueue(deadLetterQueue(queue), { durable: true })
      await channel.bindQueue(deadLetterQueue(queue), DEAD_LETTER_EXCHANGE, queue)
    }
  }

  async #startConsumer({ queue, handler, prefetch }: Consumer) {
    const channel = await this.#connection!.createChannel()
    await channel.prefetch(prefetch)
    await channel.consume(queue, async (message) => {
      if (!message) return
      let payload: unknown
      try {
        payload = JSON.parse(message.content.toString())
      } catch {
        logger.error({ queue }, 'invalid job payload, dead-lettering')
        return channel.nack(message, false, false)
      }
      try {
        await handler(payload, message)
        channel.ack(message)
      } catch (error) {
        // Redelivered once on a transient error, then dead-lettered.
        const requeue = !(error instanceof PermanentJobError) && !message.fields.redelivered
        logger.error({ err: error, queue, requeue }, 'job failed')
        channel.nack(message, false, requeue)
      }
    })
    logger.info({ queue, prefetch }, 'consuming')
  }

  /** Connect (once) and assert the topology. */
  async ready(): Promise<void> {
    if (this.#publishChannel) return
    this.#closing = false
    this.#connecting ??= this.#connect()
    await this.#connecting
    this.#connecting = null
  }

  async publish(queue: QueueName, payload: unknown): Promise<void> {
    await this.ready()
    this.#publishChannel!.publish(JOBS_EXCHANGE, queue, Buffer.from(JSON.stringify(payload)), {
      persistent: true,
      contentType: 'application/json',
    })
  }

  async consume<T>(queue: QueueName, handler: JobHandler<T>, prefetch = 1): Promise<void> {
    const consumer = { queue, handler, prefetch }
    this.#consumers.push(consumer)
    if (this.#connection) await this.#startConsumer(consumer)
    else await this.ready()
  }

  /** Messages waiting and consumers per queue (and its dead-letter queue), for the admin page. */
  async queueStats() {
    if (!this.#connection) throw new Error('not connected')
    const channel = await this.#connection.createChannel()
    try {
      const stats = []
      for (const queue of ALL_QUEUES) {
        const main = await channel.checkQueue(queue)
        const dlq = await channel.checkQueue(deadLetterQueue(queue))
        stats.push({
          queue,
          messages: main.messageCount,
          consumers: main.consumerCount,
          dead: dlq.messageCount,
        })
      }
      return stats
    } finally {
      await channel.close().catch(() => {})
    }
  }

  async close(): Promise<void> {
    this.#closing = true
    await this.#connection?.close().catch(() => {})
    this.#connection = null
    this.#publishChannel = null
  }
}

const rabbitmq = new RabbitMQ()
export default rabbitmq
