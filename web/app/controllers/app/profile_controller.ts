import type { HttpContext } from '@adonisjs/core/http'

export default class ProfileController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/profile/index', {})
  }
}
