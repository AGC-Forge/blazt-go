import { ContactGroupSchema } from '#database/schema'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Contact from '#models/contact'

export default class ContactGroup extends ContactGroupSchema {
  @manyToMany(() => Contact, {
    pivotTable: 'contact_group_members',
    pivotForeignKey: 'group_id',
    pivotRelatedForeignKey: 'contact_id',
    pivotTimestamps: { createdAt: 'created_at', updatedAt: false },
  })
  declare contacts: ManyToMany<typeof Contact>
}
