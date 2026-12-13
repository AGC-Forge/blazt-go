import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export default class ShareUserMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (!ctx.auth) {
      return next()
    }

    await ctx.auth.check()

    const user = ctx.auth.user
    if (user && !user.$preloaded.role) {
      await user.load('role')
    }

    return next()
  }
}
