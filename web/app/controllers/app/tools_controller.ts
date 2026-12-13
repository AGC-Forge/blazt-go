import type { HttpContext } from '@adonisjs/core/http'

export default class ToolsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/tools/index', {})
  }
}
