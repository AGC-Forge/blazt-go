import type { HttpContext } from '@adonisjs/core/http'

export default class AdminController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/admin/index', {})
  }
}
