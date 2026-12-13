import { BaseSchema } from '@adonisjs/lucid/schema'

/** Device fields for Phase 1: phone, profile name, connection timestamps, soft delete. */
export default class extends BaseSchema {
  protected tableName = 'channels'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      // E.164 digits of the connected number (WAHA: from session.me, Meta: display number).
      table.string('phone_number', 32).nullable()
      // WhatsApp profile / verified business name.
      table.string('display_name').nullable()
      // qr | pairing_code (WAHA only).
      table.string('connect_method', 20).nullable()
      table.text('last_error').nullable()
      table.timestamp('connected_at').nullable()
      table.timestamp('last_seen_at').nullable()
      table.timestamp('deleted_at').nullable()
      table.index(['user_id', 'deleted_at'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['user_id', 'deleted_at'])
      table.dropColumns(
        'phone_number',
        'display_name',
        'connect_method',
        'last_error',
        'connected_at',
        'last_seen_at',
        'deleted_at'
      )
    })
  }
}
