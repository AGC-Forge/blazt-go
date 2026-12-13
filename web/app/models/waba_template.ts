import { WabaTemplateSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

/** A component as Meta returns it (HEADER / BODY / FOOTER / BUTTONS). */
export type WabaComponent = {
  type: string
  format?: string
  text?: string
  buttons?: { type: string; text: string; url?: string; phone_number?: string }[]
}

export default class WabaTemplate extends WabaTemplateSchema {
  @column({ prepare: (value: WabaComponent[]) => JSON.stringify(value ?? []) })
  declare components: WabaComponent[]

  get isApproved() {
    return this.status === 'APPROVED'
  }
}
