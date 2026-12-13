import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'channels'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()')).notNullable()
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      // whatsapp_waha | whatsapp_meta
      table.string('type').notNullable().defaultTo('whatsapp_waha')
      table.string('name').notNullable()
      // disconnected | connecting | connected | failed
      table.string('status').notNullable().defaultTo('disconnected')
      // Phone number / page id / bot username, resolved once connected.
      table.string('external_id').nullable()
      // WAHA-only.
      table.string('waha_session_name').nullable().unique()
      // Secret used to verify inbound webhooks for this channel.
      table.string('webhook_secret').nullable()
      // Encrypted provider credentials (Meta/Telegram tokens) + free-form config.
      table.jsonb('credentials').notNullable().defaultTo('{}')
      table.jsonb('settings').notNullable().defaultTo('{}')

      table.timestamp('created_at').notNullable().defaultTo(this.raw('CURRENT_TIMESTAMP'))
      table.timestamp('updated_at').nullable().defaultTo(this.raw('CURRENT_TIMESTAMP'))

      table.index(['user_id'])
      table.index(['user_id', 'type'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
