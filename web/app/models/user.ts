import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { DbAccessTokensProvider, type AccessToken } from '@adonisjs/auth/access_tokens'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Role, { type RoleName } from '#models/role'
import OauthProvider from '#models/oauth_provider'
import type { Quota } from '#services/admin/app_settings'

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  /** Per-user quota override; a missing field uses the global default. */
  @column({ prepare: (value: Partial<Quota> | null) => (value ? JSON.stringify(value) : null) })
  declare quota: Partial<Quota> | null

  @belongsTo(() => Role)
  declare role: BelongsTo<typeof Role>

  @hasMany(() => OauthProvider)
  declare oauthProviders: HasMany<typeof OauthProvider>

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }

    return `${first.slice(0, 2)}`.toUpperCase()
  }

  get isAdmin() {
    return this.role?.name === 'admin'
  }

  get isSuspended() {
    return this.status === 'suspended'
  }

  get isUser() {
    return this.role?.name === 'user'
  }

  hasRole(name: RoleName) {
    return this.role?.name === name
  }

  /** True when the user's role level is >= the given threshold. */
  atLeast(level: number) {
    return (this.role?.level ?? 0) >= level
  }

  static accessTokens = DbAccessTokensProvider.forModel(User, {
    expiresIn: '7 days',
    prefix: 'oat_',
    table: 'auth_access_tokens',
    type: 'auth_token',
    tokenSecretLength: 40,
  })
  currentAccessToken?: AccessToken
}
