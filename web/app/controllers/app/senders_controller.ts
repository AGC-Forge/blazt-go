import type { HttpContext } from '@adonisjs/core/http'

export default class SendersController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/sender/index', {})
  }
}
