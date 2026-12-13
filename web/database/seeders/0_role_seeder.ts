import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Role, { ROLES } from '#models/role'

const DESCRIPTIONS: Record<string, string> = {
  admin: 'Platform administrator — manages all service and user.',
  user: 'Regular user — can access the platform and use its features.',
}

export default class extends BaseSeeder {
  async run() {
    for (const { name, level } of Object.values(ROLES)) {
      await Role.updateOrCreate({ name }, { name, level, description: DESCRIPTIONS[name] })
    }
  }
}
