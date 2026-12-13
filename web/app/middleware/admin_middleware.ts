import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Restricts a route to admins. Runs after `auth`; loads the user's role if
 * needed. Page visits are redirected to the dashboard with a flash message,
 * JSON requests get a 403.
 */
export default class AdminMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const user = ctx.auth.user
    if (!user) return ctx.response.unauthorized({ message: 'Authentication required.' })
    if (!user.role) await user.load('role')
    if (user.isAdmin) return next()

    const message = ctx.i18n.t('messages.errors.admin_only', {}, 'Admin access only.')
    if (ctx.request.accepts(['html', 'json']) === 'json' && !ctx.request.header('x-inertia')) {
      return ctx.response.forbidden({ message })
    }
    ctx.session.flash('error', message)
    return ctx.response.redirect('/app')
  }
}
