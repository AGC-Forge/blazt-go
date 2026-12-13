import { BaseSchema } from '@adonisjs/lucid/schema'

/** Phase 5: campaigns (sender), their devices, contact groups, recipients, and user settings. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('user_settings', (table) => {
      table.uuid('user_id').primary().references('id').inTable('users').onDelete('CASCADE')
      table.jsonb('sender').notNullable().defaultTo('{}')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('campaigns', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('name', 120).notNullable()
      // running | paused | stopped | completed | failed
      table.string('status', 12).notNullable().defaultTo('running')
      table
        .uuid('template_group_id')
        .nullable()
        .references('id')
        .inTable('template_groups')
        .onDelete('SET NULL')
      table.jsonb('settings').notNullable().defaultTo('{}') // snapshot at Run
      table.integer('total').notNullable().defaultTo(0)
      table.integer('sent_count').notNullable().defaultTo(0)
      table.integer('failed_count').notNullable().defaultTo(0)
      table.integer('skipped_count').notNullable().defaultTo(0)
      table.integer('delivered_count').notNullable().defaultTo(0)
      table.integer('read_count').notNullable().defaultTo(0)
      table.integer('consecutive_failures').notNullable().defaultTo(0)
      table.string('pause_reason', 40).nullable()
      table.timestamp('next_send_at').nullable()
      table.timestamp('started_at').nullable()
      table.timestamp('finished_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['user_id', 'created_at'])
      table.index(['status'])
    })

    this.schema.createTable('campaign_channels', (table) => {
      table.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE')
      table.uuid('channel_id').notNullable().references('id').inTable('channels').onDelete('CASCADE')
      table.integer('sent_count').notNullable().defaultTo(0)
      table.timestamp('last_used_at').nullable()
      table.primary(['campaign_id', 'channel_id'])
      table.index(['channel_id'])
    })

    this.schema.createTable('campaign_contact_groups', (table) => {
      table.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE')
      table
        .uuid('group_id')
        .notNullable()
        .references('id')
        .inTable('contact_groups')
        .onDelete('CASCADE')
      table.primary(['campaign_id', 'group_id'])
    })

    this.schema.createTable('campaign_recipients', (table) => {
      table.bigIncrements('id')
      table.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE')
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.uuid('contact_id').nullable().references('id').inTable('contacts').onDelete('SET NULL')
      table.string('phone_e164', 20).notNullable()
      table.string('name', 150).nullable()
      // pending | sending | sent | delivered | read | failed | skipped
      table.string('status', 10).notNullable().defaultTo('pending')
      table.smallint('attempt').notNullable().defaultTo(0)
      table.uuid('channel_id').nullable().references('id').inTable('channels').onDelete('SET NULL')
      table
        .uuid('template_id')
        .nullable()
        .references('id')
        .inTable('message_templates')
        .onDelete('SET NULL')
      table.text('message').nullable() // rendered text actually sent
      table.string('provider_message_id', 255).nullable()
      table.string('error', 255).nullable()
      table.timestamp('next_attempt_at').nullable()
      table.timestamp('sent_at').nullable()
      table.timestamp('delivered_at').nullable()
      table.timestamp('read_at').nullable()
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.unique(['campaign_id', 'phone_e164'])
      table.index(['campaign_id', 'status', 'id'])
      table.index(['provider_message_id'])
      table.index(['user_id', 'created_at'])
      table.index(['user_id', 'phone_e164', 'sent_at'])
    })
  }

  async down() {
    this.schema.dropTable('campaign_recipients')
    this.schema.dropTable('campaign_contact_groups')
    this.schema.dropTable('campaign_channels')
    this.schema.dropTable('campaigns')
    this.schema.dropTable('user_settings')
  }
}
