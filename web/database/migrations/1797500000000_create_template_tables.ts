import { BaseSchema } from '@adonisjs/lucid/schema'

/** Phase 4: message templates, their groups, uploaded media and synced WABA templates. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('media_files', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('bucket', 63).notNullable()
      table.string('object_key', 255).notNullable().unique()
      table.string('kind', 10).notNullable() // image | video | document
      table.string('mime', 100).notNullable()
      table.bigInteger('size').notNullable()
      table.string('original_name', 255).nullable()
      // pending (upload URL issued) | ready (upload verified) | deleting (queued for removal)
      table.string('status', 10).notNullable().defaultTo('pending')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['status', 'updated_at'])
      table.index(['user_id'])
    })

    this.schema.createTable('template_groups', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('name', 100).notNullable()
      table.text('description').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['user_id', 'name'])
    })

    // Templates synced from a Meta WABA device (cannot be authored in the app).
    this.schema.createTable('waba_templates', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table
        .uuid('channel_id')
        .notNullable()
        .references('id')
        .inTable('channels')
        .onDelete('CASCADE')
      table.string('meta_id', 64).notNullable()
      table.string('name', 512).notNullable()
      table.string('language', 15).notNullable()
      table.string('category', 30).nullable()
      table.string('status', 30).notNullable()
      table.jsonb('components').notNullable().defaultTo('[]')
      table.timestamp('synced_at').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['channel_id', 'meta_id'])
    })

    this.schema.createTable('message_templates', (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE')
      table
        .uuid('group_id')
        .notNullable()
        .references('id')
        .inTable('template_groups')
        .onDelete('CASCADE')
      table.string('name', 100).notNullable()
      // text | media | poll | waba
      table.string('type', 10).notNullable()
      table.text('body').nullable()
      table
        .uuid('media_file_id')
        .nullable()
        .references('id')
        .inTable('media_files')
        .onDelete('SET NULL')
      table.jsonb('poll').nullable() // { question, options[], multiple }
      table
        .uuid('waba_template_id')
        .nullable()
        .references('id')
        .inTable('waba_templates')
        .onDelete('SET NULL')
      table.jsonb('waba_params').nullable() // { body: string[], header: string[] }
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['group_id', 'created_at'])
      table.index(['media_file_id'])
    })
  }

  async down() {
    this.schema.dropTable('message_templates')
    this.schema.dropTable('waba_templates')
    this.schema.dropTable('template_groups')
    this.schema.dropTable('media_files')
  }
}
