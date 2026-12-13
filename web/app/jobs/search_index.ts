import redis from '@adonisjs/redis/services/main'
import MessageSearch from '#services/search/message_search'

export const SEARCH_QUEUED_KEY = 'search:messages:queued'

/** Pushes changed message rows to Typesense (the scheduler queues this every few seconds). */
export default async function searchIndex() {
  await redis.del(SEARCH_QUEUED_KEY)
  await MessageSearch.sync()
}
