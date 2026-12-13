import { ContactSchema } from '#database/schema'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import ContactGroup from '#models/contact_group'

export type WaStatus = 'not_checked' | 'active' | 'inactive'
export const WA_STATUSES: WaStatus[] = ['not_checked', 'active', 'inactive']

export default class Contact extends ContactSchema {
  @manyToMany(() => ContactGroup, {
    pivotTable: 'contact_group_members',
    pivotForeignKey: 'contact_id',
    pivotRelatedForeignKey: 'group_id',
    pivotTimestamps: { createdAt: 'created_at', updatedAt: false },
  })
  declare groups: ManyToMany<typeof ContactGroup>

  /** Digits only, as WhatsApp chat ids use them (6281234...). */
  get phoneDigits() {
    return this.phoneE164.replace(/^\+/, '')
  }
}
