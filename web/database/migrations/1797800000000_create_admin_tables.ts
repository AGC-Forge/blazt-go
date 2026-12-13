import { BaseSchema } from '@adonisjs/lucid/schema'

/** Phase 7: audit log, global app settings, per-user quota overrides. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('audit_logs', (table) => {
      table.bigIncrements('id')
      table.uuid('actor_id').nullable().references('id').inTable('users').onDelete('SET NULL')
      // Set while an admin is logged in as another user.
      table
        .uuid('impersonator_id')
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('actor_email', 254).nullable() // kept when the user is deleted / for failed logins
      table.string('action', 60).notNullable()
      table.string('subject_type', 40).nullable()
      table.string('subject_id', 64).nullable()
      table.string('subject_label', 200).nullable()
      table.string('ip', 45).nullable()
      table.string('user_agent', 255).nullable()
      table.jsonb('meta').notNullable().defaultTo('{}')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.index(['created_at'])
      table.index(['actor_id', 'created_at'])
      table.index(['action', 'created_at'])
      table.index(['subject_type', 'subject_id'])
    })

    this.schema.createTable('app_settings', (table) => {
      table.string('key', 60).primary()
      table.jsonb('value').notNullable()
      table.uuid('updated_by').nullable().references('id').inTable('users').onDelete('SET NULL')
      table.timestamp('updated_at').notNullable().defaultTo(this.now())
    })

    this.schema.alterTable('users', (table) => {
      // null = use the global defaults; a field set here overrides it for this user.
      table.jsonb('quota').nullable()
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => table.dropColumn('quota'))
    this.schema.dropTable('app_settings')
    this.schema.dropTable('audit_logs')
  }
}
