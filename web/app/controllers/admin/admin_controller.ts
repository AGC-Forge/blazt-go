import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import AppSettingsService from '#services/admin/app_settings'

export default class AdminController {
  async index({ inertia }: HttpContext) {
    const [[users], [audit], settings] = await Promise.all([
      db
        .from('users')
        .select(
          db.raw('count(*)::int as total'),
          db.raw(`count(*) filter (where status = 'suspended')::int as suspended`)
        ),
      db
        .from('audit_logs')
        .where('created_at', '>', db.raw(`now() - interval '24 hours'`))
        .count('* as n'),
      AppSettingsService.get(),
    ])
    return inertia.render('app/admin/index', {
      stats: {
        users: Number(users.total),
        suspended: Number(users.suspended),
        auditToday: Number(audit.n),
        maintenance: settings.maintenance,
        registrationOpen: settings.registrationOpen,
      },
    })
  }
}
