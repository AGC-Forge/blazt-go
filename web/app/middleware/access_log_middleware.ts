import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

const QUIET = /^\/(assets|@vite|@id|node_modules|favicon|health$|robots\.txt)/

/**
 * One log line per request: method, path, status, duration and user, tagged
 * with the request id (also sent back as X-Request-Id for support questions).
 */
export default class AccessLogMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const started = performance.now()
    ctx.response.header('X-Request-Id', ctx.request.id() ?? '')
    try {
      await next()
    } finally {
      const path = ctx.request.url()
      if (!QUIET.test(path)) {
        const status = ctx.response.getStatus()
        const line = {
          method: ctx.request.method(),
          path,
          status,
          ms: Math.round(performance.now() - started),
          user: ctx.auth?.user?.id,
          ip: ctx.request.ip(),
        }
        if (status >= 500) ctx.logger.error(line, 'request failed')
        else ctx.logger.info(line, 'request')
      }
    }
  }
}
