import type { JobHandler } from '#services/queue/rabbitmq'
import type { QueueName } from '#services/queue/queues'

/**
 * Queue -> handler. Filled in as each phase lands (campaign.tick in Phase 5,
 * contact.validate in Phase 3, ...). A worker skips queues with no handler yet.
 */
export const jobHandlers: Partial<Record<QueueName, JobHandler>> = {}

/** Messages a worker may hold unacked per queue (sends run one at a time per worker). */
export const queuePrefetch: Partial<Record<QueueName, number>> = {
  'campaign.tick': 10,
  'contact.validate': 5,
  'webhook.inbound': 20,
  'search.index': 50,
  'media.cleanup': 10,
}
