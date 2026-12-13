/**
 * RabbitMQ topology. Every work queue is bound to the `blazt.jobs` direct
 * exchange by its own name and dead-letters to `<queue>.dlq` through `blazt.dlx`.
 */
export const JOBS_EXCHANGE = 'blazt.jobs'
export const DEAD_LETTER_EXCHANGE = 'blazt.dlx'

export const QUEUES = {
  /** One send to one recipient of a running campaign. */
  campaignTick: 'campaign.tick',
  /** Parse an uploaded TXT/CSV or pasted list into contacts. */
  contactImport: 'contact.import',
  /** Check whether phone numbers are registered on WhatsApp. */
  contactValidate: 'contact.validate',
  /** Inbound WAHA / Meta webhook events (status updates, STOP opt-out). */
  webhookInbound: 'webhook.inbound',
  /** Sync changed rows to Typesense. */
  searchIndex: 'search.index',
  /** Delete MinIO objects that are no longer referenced. */
  mediaCleanup: 'media.cleanup',
} as const

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES]

export const ALL_QUEUES = Object.values(QUEUES) as QueueName[]

export function isQueueName(value: string): value is QueueName {
  return (ALL_QUEUES as string[]).includes(value)
}

export function deadLetterQueue(queue: QueueName) {
  return `${queue}.dlq`
}
