import type User from '#models/user'
import { BaseTransformer } from '@adonisjs/core/transformers'
import RoleTransformer from '#transformers/role_transformer'

export default class UserTransformer extends BaseTransformer<User> {
  toObject() {
    return {
      ...this.pick(this.resource, [
        'id',
        'fullName',
        'email',
        'isActive',
        'roleId',
        'status',
        'lastLoginAt',
        'emailVerifiedAt',
        'createdAt',
        'updatedAt',
      ]),
      initials: this.resource.initials,
      role: this.resource.role ? RoleTransformer.transform(this.resource.role) : null,
    }
  }
}
