import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

/** Rebuilds the Typesense message history index from Postgres. */
export default class SearchReindex extends BaseCommand {
  static commandName = 'search:reindex'
  static description = 'Drop and rebuild the Typesense message history index from Postgres'
  static options: CommandOptions = { startApp: true }

  async run() {
    const { default: MessageSearch } = await import('#services/search/message_search')
    const started = Date.now()
    const total = await MessageSearch.reindex((count) => this.logger.info(`indexed ${count}`))
    this.logger.success(
      `indexed ${total} messages in ${((Date.now() - started) / 1000).toFixed(1)}s`
    )
  }
}
