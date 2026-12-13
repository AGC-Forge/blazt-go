import { ContactImportSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export type ContactImportStatus = 'pending' | 'running' | 'completed' | 'failed'
export type ContactImportSource = 'txt' | 'csv' | 'bulk'
export type InvalidSample = { line: number; value: string }

export default class ContactImport extends ContactImportSchema {
  // pg sends JS arrays as Postgres arrays, so a jsonb array must be stringified.
  @column({ prepare: (value: InvalidSample[] | null) => JSON.stringify(value ?? []) })
  declare invalidSamples: InvalidSample[]

  get isFinished() {
    return this.status === 'completed' || this.status === 'failed'
  }
}
