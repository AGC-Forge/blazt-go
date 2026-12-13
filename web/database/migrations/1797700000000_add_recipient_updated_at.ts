import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * `updated_at` on campaign_recipients, kept by a trigger so every write path
 * (bulk inserts, stop, receipts) moves it. The search indexer reads rows changed
 * since its cursor, and the dashboard counts failures by the day they happened.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('campaign_recipients', (table) => {
      table.timestamp('updated_at').notNullable().defaultTo(this.now())
      table.index(['updated_at', 'id'])
      table.index(['user_id', 'sent_at'])
      table.index(['user_id', 'updated_at'])
    })
    this.schema.raw(`
      create or replace function campaign_recipients_touch() returns trigger as $$
      begin
        new.updated_at := clock_timestamp();
        return new;
      end
      $$ language plpgsql
    `)
    this.schema.raw(`
      create trigger campaign_recipients_touch
      before update on campaign_recipients
      for each row execute function campaign_recipients_touch()
    `)
  }

  async down() {
    this.schema.raw('drop trigger if exists campaign_recipients_touch on campaign_recipients')
    this.schema.raw('drop function if exists campaign_recipients_touch()')
    this.schema.alterTable('campaign_recipients', (table) => {
      table.dropIndex(['updated_at', 'id'])
      table.dropIndex(['user_id', 'sent_at'])
      table.dropIndex(['user_id', 'updated_at'])
      table.dropColumn('updated_at')
    })
  }
}
