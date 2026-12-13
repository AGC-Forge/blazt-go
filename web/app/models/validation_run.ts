import { ValidationRunSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Channel from '#models/channel'

export type ValidationMode = 'database' | 'manual'
export type ValidationRunStatus =
  'pending' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed'
export type ValidationScope = { groupId?: string | null; statuses?: string[] }

export default class ValidationRun extends ValidationRunSchema {
  @column()
  declare scope: ValidationScope

  @belongsTo(() => Channel)
  declare channel: BelongsTo<typeof Channel>

  get isActive() {
    return this.status === 'pending' || this.status === 'running'
  }

  get isFinished() {
    return ['completed', 'cancelled', 'failed'].includes(this.status)
  }
}
