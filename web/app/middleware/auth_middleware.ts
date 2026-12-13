import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Authenticators } from '@adonisjs/auth/types'

export default class AuthMiddleware {
  redirectTo = '/login'

  async handle(
    ctx: HttpContext,
    next: NextFn,
    options: { guards?: (keyof Authenticators)[] } = {}
  ) {
    await ctx.auth.authenticateUsing(options.guards, { loginRoute: this.redirectTo })

    // A suspended account is signed out on its next request.
    if (ctx.auth.user?.status === 'suspended') {
      await ctx.auth.use('web').logout()
      const message = ctx.i18n.t('messages.auth.suspended', {}, 'This account is suspended.')
      if (ctx.request.accepts(['html', 'json']) === 'json' && !ctx.request.header('x-inertia')) {
        return ctx.response.unauthorized({ message })
      }
      ctx.session.flash('error', message)
      return ctx.response.redirect(this.redirectTo)
    }
    return next()
  }
}
