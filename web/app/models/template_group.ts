import { TemplateGroupSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import MessageTemplate from '#models/message_template'

export default class TemplateGroup extends TemplateGroupSchema {
  @hasMany(() => MessageTemplate, { foreignKey: 'groupId' })
  declare templates: HasMany<typeof MessageTemplate>
}
