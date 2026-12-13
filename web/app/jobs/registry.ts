import type { JobHandler } from '#services/queue/rabbitmq'
import type { QueueName } from '#services/queue/queues'
import webhookInbound from '#jobs/webhook_inbound'
import contactImport from '#jobs/contact_import'
import contactValidate from '#jobs/contact_validate'
import mediaCleanup from '#jobs/media_cleanup'
import campaignTick from '#jobs/campaign_tick'
import searchIndex from '#jobs/search_index'

/**
 * Queue -> handler. Filled in as each phase lands (campaign.tick in Phase 5,
 * contact.validate in Phase 3, ...). A worker skips queues with no handler yet.
 */
export const jobHandlers: Partial<Record<QueueName, JobHandler>> = {
  'webhook.inbound': webhookInbound,
  'contact.import': contactImport,
  'contact.validate': contactValidate,
  'media.cleanup': mediaCleanup,
  'campaign.tick': campaignTick,
  'search.index': searchIndex,
}

/** Messages a worker may hold unacked per queue (sends run one at a time per worker). */
export const queuePrefetch: Partial<Record<QueueName, number>> = {
  'campaign.tick': 10,
  'contact.import': 1,
  'contact.validate': 5,
  'webhook.inbound': 20,
  'search.index': 50,
  'media.cleanup': 10,
}
