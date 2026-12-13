import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { ALL_QUEUES, isQueueName, type QueueName } from '#services/queue/queues'

export default class WorkerRun extends BaseCommand {
  static commandName = 'worker:run'
  static description = 'Consume jobs from RabbitMQ queues'
  static options: CommandOptions = { startApp: true, staysAlive: true }

  @flags.string({ description: 'Comma-separated queue names, or "all"', default: 'all' })
  declare queues: string

  async run() {
    const { default: rabbitmq } = await import('#services/queue/rabbitmq')
    const { jobHandlers, queuePrefetch } = await import('#jobs/registry')

    const requested =
      this.queues === 'all' ? ALL_QUEUES : this.queues.split(',').map((q) => q.trim())
    const unknown = requested.filter((q) => !isQueueName(q))
    if (unknown.length) {
      this.logger.error(`Unknown queue(s): ${unknown.join(', ')}`)
      this.exitCode = 1
      return this.terminate()
    }

    await rabbitmq.ready()
    for (const queue of requested as QueueName[]) {
      const handler = jobHandlers[queue]
      if (!handler) {
        this.logger.warning(`No handler for "${queue}" yet, skipping`)
        continue
      }
      await rabbitmq.consume(queue, handler, queuePrefetch[queue] ?? 1)
      this.logger.info(`Consuming "${queue}"`)
    }

    this.app.terminating(async () => {
      await rabbitmq.close()
    })
    this.logger.info('Worker running. Press Ctrl+C to stop.')
  }
}
