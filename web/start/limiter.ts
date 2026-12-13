import app from '@adonisjs/core/services/app'
import limiter from '@adonisjs/limiter/services/main'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Rate limits. Counters live in the LIMITER_STORE (Redis in dev/production).
 * The real client IP is used behind nginx/cloudflared because `trustProxy`
 * is enabled in config/app.ts. Tests run without limits (see bin/test.ts).
 */
const off = () => app.inTest && process.env.TEST_RATE_LIMITS !== 'on'

/** Signed-in user, else the client IP. */
const who = (ctx: HttpContext) =>
  ctx.auth.user ? `user_${ctx.auth.user.id}` : `ip_${ctx.request.ip()}`

/**
 * Public auth endpoints (login, signup, password reset): blunts brute force and
 * credential stuffing. 8 attempts a minute per IP, then blocked for 15 minutes.
 */
export const authThrottle = limiter.define('auth', () =>
  off() ? limiter.noLimit() : limiter.allowRequests(8).every('1 minute').blockFor('15 mins')
)

/**
 * Every request inside the app, per user. Generous: pages poll progress every
 * few seconds, so this only stops runaway scripts.
 */
export const apiThrottle = limiter.define('api', (ctx) =>
  off() ? limiter.noLimit() : limiter.allowRequests(600).every('1 minute').usingKey(who(ctx))
)

/**
 * Expensive actions (imports, exports, validator and campaign starts, uploads,
 * device sessions, WABA sync), per user.
 */
export const heavyThrottle = limiter.define('heavy', (ctx) =>
  off() ? limiter.noLimit() : limiter.allowRequests(30).every('1 minute').usingKey(who(ctx))
)

/**
 * Public webhook from Meta, per IP. WAHA posts over the internal docker network
 * and is verified per device, so it is not limited here.
 */
export const webhookThrottle = limiter.define('webhook', (ctx) =>
  off()
    ? limiter.noLimit()
    : limiter.allowRequests(3000).every('1 minute').usingKey(`ip_${ctx.request.ip()}`)
)
