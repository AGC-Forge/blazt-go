import { ChannelSchema } from '#database/schema'
import { belongsTo, scope } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import encryption from '@adonisjs/core/services/encryption'
import User from '#models/user'
import type { ChannelStatus, ChannelType } from '#services/messaging/constants'

/**
 * A WhatsApp device: a WAHA session or a Meta WhatsApp Cloud API number.
 * Removed devices are soft deleted (`deleted_at`) so stats can count them.
 */
export default class Channel extends ChannelSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  /** Devices that are not removed. */
  static active = scope((query) => {
    query.whereNull('deleted_at')
  })

  /** Devices owned by a user. */
  static ownedBy = scope((query, userId: string) => {
    query.where('user_id', userId)
  })

  get channelType() {
    return this.type as ChannelType
  }

  get channelStatus() {
    return this.status as ChannelStatus
  }

  get isWaha() {
    return this.type === 'whatsapp_waha'
  }

  get isMeta() {
    return this.type === 'whatsapp_meta'
  }

  get isConnected() {
    return this.status === 'connected'
  }

  get isRemoved() {
    return this.deletedAt !== null
  }

  /** Read a provider credential, decrypting it. Returns null if absent/invalid. */
  getCredential(key: string): string | null {
    const raw = (this.credentials as Record<string, string> | null)?.[key]
    if (!raw) return null
    try {
      return encryption.decrypt<string>(raw)
    } catch {
      return null
    }
  }

  /** Store a provider credential encrypted at rest. */
  setCredential(key: string, value: string) {
    this.credentials = {
      ...((this.credentials as Record<string, string>) ?? {}),
      [key]: encryption.encrypt(value),
    }
  }
}
