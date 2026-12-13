import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import AppSettingsService from '#services/admin/app_settings'

/**
 * While the admin has maintenance mode on, the app is closed to everyone but
 * admins (pages get a maintenance screen, JSON calls a 503). Sending in the
 * background keeps running.
 */
export default class MaintenanceMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const settings = await AppSettingsService.get()
    if (!settings.maintenance) return next()
    const user = ctx.auth.user
    if (user && !user.role) await user.load('role')
    if (user?.isAdmin) return next()

    const message =
      settings.maintenanceMessage ||
      ctx.i18n.t('messages.maintenance.default', {}, 'We are doing maintenance. Back soon.')
    ctx.response.status(503)
    if (ctx.request.accepts(['html', 'json']) === 'json' && !ctx.request.header('x-inertia')) {
      return ctx.response.send({ code: 'maintenance', message })
    }
    // A middleware's return value is not the response body: send the page explicitly.
    const page = await ctx.inertia.render('errors/maintenance', { message })
    ctx.response.status(503).send(page)
  }
}
