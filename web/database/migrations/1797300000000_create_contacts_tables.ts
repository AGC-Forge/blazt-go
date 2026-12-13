import { BaseSchema } from '@adonisjs/lucid/schema'

/** Phase 2: contact groups, contacts, group membership and import runs. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('contact_groups', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('name', 100).notNullable()
      table.string('description', 255).nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['user_id', 'name'])
    })

    this.schema.createTable('contacts', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('name', 150).nullable()
      // E.164 with the leading "+", e.g. +6281234567890.
      table.string('phone_e164', 20).notNullable()
      // ISO 3166-1 alpha-2 derived from the number, e.g. ID.
      table.string('country_code', 2).nullable()
      // not_checked | active | inactive (set by the number validator).
      table.string('wa_status', 20).notNullable().defaultTo('not_checked')
      table.timestamp('checked_at').nullable()
      table.boolean('opted_out').notNullable().defaultTo(false)
      table.timestamp('opted_out_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['user_id', 'phone_e164'])
      table.index(['user_id', 'created_at'])
      table.index(['user_id', 'wa_status'])
      table.index(['user_id', 'country_code'])
    })

    this.schema.createTable('contact_group_members', (table) => {
      table
        .uuid('group_id')
        .notNullable()
        .references('id')
        .inTable('contact_groups')
        .onDelete('CASCADE')
      table
        .uuid('contact_id')
        .notNullable()
        .references('id')
        .inTable('contacts')
        .onDelete('CASCADE')
      table.timestamp('created_at').notNullable().defaultTo(this.now())
      table.primary(['group_id', 'contact_id'])
      table.index(['contact_id'])
    })

    this.schema.createTable('contact_imports', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table
        .uuid('group_id')
        .nullable()
        .references('id')
        .inTable('contact_groups')
        .onDelete('SET NULL')
      // txt | csv | bulk
      table.string('source', 10).notNullable()
      table.string('file_name', 255).nullable()
      table.string('file_key', 255).nullable()
      table.string('default_country', 2).nullable()
      // pending | running | completed | failed
      table.string('status', 20).notNullable().defaultTo('pending')
      table.integer('total_rows').notNullable().defaultTo(0)
      table.integer('processed_rows').notNullable().defaultTo(0)
      table.integer('created_count').notNullable().defaultTo(0)
      table.integer('existing_count').notNullable().defaultTo(0)
      table.integer('duplicate_count').notNullable().defaultTo(0)
      table.integer('invalid_count').notNullable().defaultTo(0)
      table.jsonb('invalid_samples').notNullable().defaultTo('[]')
      table.text('error').nullable()
      table.timestamp('started_at').nullable()
      table.timestamp('finished_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['user_id', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable('contact_imports')
    this.schema.dropTable('contact_group_members')
    this.schema.dropTable('contacts')
    this.schema.dropTable('contact_groups')
  }
}
