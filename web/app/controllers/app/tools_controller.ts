import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'

export default class ToolsController {
  async index({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const [row] = await db.from('contacts').where('user_id', user.id).count('* as total')
    return inertia.render('app/tools/index', { contactCount: Number(row.total) })
  }
}
