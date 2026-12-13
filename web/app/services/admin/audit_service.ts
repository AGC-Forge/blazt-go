import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'

export const IMPERSONATOR_SESSION_KEY = 'impersonator_id'

export type AuditSubject = { type: string; id?: string | number | null; label?: string | null }

/**
 * Append-only audit trail. Writing never throws: a failed audit insert is
 * logged and the user's action still goes through.
 */
export default class AuditService {
  static async log(
    ctx: HttpContext | null,
    action: string,
    options: {
      subject?: AuditSubject | null
      meta?: Record<string, unknown>
      /** Defaults to the logged-in user. */
      actor?: { id: string | null; email?: string | null } | null
    } = {}
  ) {
    try {
      const user = ctx?.auth?.user
      const actor =
        options.actor !== undefined
          ? options.actor
          : user
            ? { id: user.id, email: user.email }
            : null
      const impersonator = ctx?.session?.get(IMPERSONATOR_SESSION_KEY) ?? null
      await db.table('audit_logs').insert({
        actor_id: actor?.id ?? null,
        actor_email: actor?.email?.slice(0, 254) ?? null,
        impersonator_id: impersonator,
        action,
        subject_type: options.subject?.type ?? null,
        subject_id:
          options.subject?.id === undefined || options.subject?.id === null
            ? null
            : String(options.subject.id),
        subject_label: options.subject?.label?.slice(0, 200) ?? null,
        ip: ctx?.request.ip()?.slice(0, 45) ?? null,
        user_agent: ctx?.request.header('user-agent')?.slice(0, 255) ?? null,
        meta: JSON.stringify(options.meta ?? {}),
        created_at: new Date(),
      })
    } catch (error) {
      logger.error({ err: error, action }, 'audit log write failed')
    }
  }
}
