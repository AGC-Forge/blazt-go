import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import vine from '@vinejs/vine'
import { DateTime } from 'luxon'

const PER_PAGE = 50

const listValidator = vine.create({
  q: vine.string().trim().maxLength(100).optional(), // actor email / subject
  action: vine.string().trim().maxLength(60).optional(),
  from: vine
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: vine
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  page: vine.number().min(1).max(10_000).optional(),
})

export default class AuditLogsController {
  async index({ inertia }: HttpContext) {
    const actions = await db.from('audit_logs').distinct('action').orderBy('action')
    return inertia.render('app/admin/audit/index', {
      actions: actions.map((a) => a.action as string),
    })
  }

  async list({ request }: HttpContext) {
    const { q, action, from, to, page = 1 } = await listValidator.validate(request.qs())
    const query = db
      .from('audit_logs as a')
      .leftJoin('users as u', 'u.id', 'a.actor_id')
      .leftJoin('users as i', 'i.id', 'a.impersonator_id')
      .select(
        'a.id',
        'a.action',
        'a.subject_type as subjectType',
        'a.subject_id as subjectId',
        'a.subject_label as subjectLabel',
        'a.ip',
        'a.user_agent as userAgent',
        'a.meta',
        'a.created_at as createdAt',
        db.raw('coalesce(u.email, a.actor_email) as "actorEmail"'),
        'u.full_name as actorName',
        'i.email as impersonatorEmail'
      )
      .orderBy('a.id', 'desc')
    if (action) query.where('a.action', action)
    if (from) query.where('a.created_at', '>=', DateTime.fromISO(from).startOf('day').toJSDate())
    if (to)
      query.where(
        'a.created_at',
        '<',
        DateTime.fromISO(to).plus({ days: 1 }).startOf('day').toJSDate()
      )
    if (q) {
      query.where((w) =>
        w
          .whereILike('u.email', `%${q}%`)
          .orWhereILike('a.actor_email', `%${q}%`)
          .orWhereILike('a.subject_label', `%${q}%`)
          .orWhere('a.ip', q)
      )
    }
    const paginator = await query.paginate(page, PER_PAGE)
    return {
      data: paginator.all().map((r) => ({
        ...r,
        id: String(r.id),
        createdAt: new Date(r.createdAt).toISOString(),
      })),
      meta: { total: paginator.total, page: paginator.currentPage, lastPage: paginator.lastPage },
    }
  }
}
