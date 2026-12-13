import { ChannelSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import encryption from '@adonisjs/core/services/encryption'
import User from '#models/user'
import type { MediaItem } from '#services/storage/media_helpers'

export type FirstReplyContentType = 'text' | 'image' | 'video' | 'document' | 'hybrid'

/** Auto first-reply config persisted in `channels.settings.firstReply`. */
export type FirstReplyConfig = {
  enabled: boolean
  contentType: FirstReplyContentType
  body?: string | null
  mediaItems?: MediaItem[]
}

export default class Channel extends ChannelSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  get isWaha() {
    return this.type === 'whatsapp_waha'
  }

  get isMeta() {
    return this.type === 'whatsapp_meta'
  }

  get isConnected() {
    return this.status === 'connected'
  }

  get isConnecting() {
    return this.status === 'connecting'
  }

  get isDisconnected() {
    return this.status === 'disconnected'
  }

  get isFailed() {
    return this.status === 'failed'
  }

  @hasMany(() => User)
  declare users: HasMany<typeof User>

  /** Parsed auto first-reply config (null when unset). */
  get firstReplyConfig(): FirstReplyConfig | null {
    const settings = this.settings as Record<string, unknown> | null
    return (settings?.firstReply as FirstReplyConfig | undefined) ?? null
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
