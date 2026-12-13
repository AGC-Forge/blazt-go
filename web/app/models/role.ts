import { RoleSchema } from '#database/schema'

export const ROLES = {
  admin: { name: 'admin', level: 100 },
  user: { name: 'user', level: 50 },
} as const

export type RoleName = (typeof ROLES)[keyof typeof ROLES]['name']

export const ROLE_LEVELS = {
  admin: 100,
  user: 50,
} as const satisfies Record<RoleName, number>

export default class Role extends RoleSchema {}
