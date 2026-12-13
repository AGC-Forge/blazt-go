import { BaseSchema } from '@adonisjs/lucid/schema'

/** Phase 3: WhatsApp number validation runs and their per-number results. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('validation_runs', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.uuid('channel_id').nullable().references('id').inTable('channels').onDelete('SET NULL')
      // database (saved contacts) | manual (pasted numbers)
      table.string('mode', 10).notNullable()
      // pending | running | paused | completed | cancelled | failed
      table.string('status', 20).notNullable().defaultTo('pending')
      // Database mode scope: { groupId, statuses } — kept for display.
      table.jsonb('scope').notNullable().defaultTo('{}')
      table.integer('delay_ms').notNullable().defaultTo(1000)
      table.integer('total').notNullable().defaultTo(0)
      table.integer('processed').notNullable().defaultTo(0)
      table.integer('active_count').notNullable().defaultTo(0)
      table.integer('inactive_count').notNullable().defaultTo(0)
      table.integer('error_count').notNullable().defaultTo(0)
      table.integer('invalid_count').notNullable().defaultTo(0)
      table.text('error').nullable()
      table.timestamp('started_at').nullable()
      table.timestamp('finished_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['user_id', 'created_at'])
    })

    this.schema.createTable('validation_results', (table) => {
      table.bigIncrements('id')
      table
        .uuid('run_id')
        .notNullable()
        .references('id')
        .inTable('validation_runs')
        .onDelete('CASCADE')
      table.uuid('contact_id').nullable().references('id').inTable('contacts').onDelete('SET NULL')
      table.string('phone_e164', 20).notNullable()
      // pending | active | inactive | error
      table.string('status', 10).notNullable().defaultTo('pending')
      table.string('error', 255).nullable()
      table.timestamp('checked_at').nullable()
      table.unique(['run_id', 'phone_e164'])
      table.index(['run_id', 'status', 'id'])
    })
  }

  async down() {
    this.schema.dropTable('validation_results')
    this.schema.dropTable('validation_runs')
  }
}
