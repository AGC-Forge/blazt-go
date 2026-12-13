import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import vine from '@vinejs/vine'
import { errors as lucidErrors } from '@adonisjs/lucid'
import User from '#models/user'
import Role from '#models/role'
import Campaign from '#models/campaign'
import AppSettingsService, { QUOTA_KEYS, type Quota } from '#services/admin/app_settings'
import AuditService, { IMPERSONATOR_SESSION_KEY } from '#services/admin/audit_service'
import QuotaService from '#services/admin/quota_service'
import CampaignService from '#services/sender/campaign_service'
import { DEFAULT_SENDER_SETTINGS } from '#services/sender/sender_settings'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PER_PAGE = 25
const LABEL_KEY = 'impersonator_label'

const listValidator = vine.create({
  q: vine.string().trim().maxLength(100).optional(),
  role: vine.enum(['admin', 'user']).optional(),
  status: vine.enum(['active', 'suspended']).optional(),
  page: vine.number().min(1).optional(),
})

const quotaOverride = () => vine.number().min(0).max(10_000_000).nullable().optional()

const updateValidator = vine.create({
  role: vine.enum(['admin', 'user']).optional(),
  status: vine.enum(['active', 'suspended']).optional(),
  quota: vine
    .object({
      devices: quotaOverride(),
      contacts: quotaOverride(),
      activeCampaigns: quotaOverride(),
      messagesPerDay: quotaOverride(),
    })
    .optional(),
})

export default class UsersController {
  async index({ inertia }: HttpContext) {
    const { quota } = await AppSettingsService.get()
    return inertia.render('app/admin/users/index', { defaultQuota: quota })
  }

  async list({ request, auth }: HttpContext) {
    const { q, role, status, page = 1 } = await listValidator.validate(request.qs())
    const query = db
      .from('users as u')
      .leftJoin('roles as r', 'r.id', 'u.role_id')
      .select(
        'u.id',
        'u.full_name as fullName',
        'u.email',
        'u.status',
        'u.quota',
        'u.last_login_at as lastLoginAt',
        'u.created_at as createdAt',
        'r.name as role',
        db.raw(
          '(select count(*)::int from channels c where c.user_id = u.id and c.deleted_at is null) as devices'
        ),
        db.raw('(select count(*)::int from contacts c where c.user_id = u.id) as contacts'),
        db.raw(
          `(select count(*)::int from campaigns c where c.user_id = u.id and c.status in ('running', 'paused')) as "activeCampaigns"`
        )
      )
      .orderBy('u.created_at', 'asc')
    if (q)
      query.where((w) => w.whereILike('u.email', `%${q}%`).orWhereILike('u.full_name', `%${q}%`))
    if (role) query.where('r.name', role)
    if (status) query.where('u.status', status)

    const paginator = await query.paginate(page, PER_PAGE)
    const rows = paginator.all()
    // Messages sent today per user (Redis counters keyed by each user's own day).
    const zones = rows.length
      ? await db
          .from('user_settings')
          .whereIn(
            'user_id',
            rows.map((r) => r.id)
          )
          .select('user_id', db.raw(`sender->>'timezone' as tz`))
      : []
    const zoneOf = new Map(zones.map((z) => [z.user_id as string, (z.tz as string) || null]))
    const sentToday = rows.length
      ? await redis.mget(
          ...rows.map((r) =>
            QuotaService.dayKey(r.id, zoneOf.get(r.id) ?? DEFAULT_SENDER_SETTINGS.timezone)
          )
        )
      : []
    return {
      me: auth.getUserOrFail().id,
      data: rows.map((r, i) => ({
        id: r.id as string,
        fullName: (r.fullName as string | null) ?? null,
        email: r.email as string,
        role: (r.role as string | null) ?? 'user',
        status: r.status as string,
        quota: (r.quota as Partial<Quota> | null) ?? null,
        lastLoginAt: r.lastLoginAt ? new Date(r.lastLoginAt).toISOString() : null,
        createdAt: new Date(r.createdAt).toISOString(),
        usage: {
          devices: Number(r.devices),
          contacts: Number(r.contacts),
          activeCampaigns: Number(r.activeCampaigns),
          messagesPerDay: Number(sentToday[i] ?? 0),
        },
      })),
      meta: {
        total: paginator.total,
        page: paginator.currentPage,
        lastPage: paginator.lastPage,
      },
    }
  }

  async update(ctx: HttpContext) {
    const { request, auth, response, i18n } = ctx
    const admin = auth.getUserOrFail()
    const user = await this.#find(ctx.params.id)
    const input = await request.validateUsing(updateValidator)
    const fail = (code: string) =>
      response.unprocessableEntity({
        code,
        message: i18n.t(`messages.admin.errors.${code}`, {}, code),
      })

    // An admin cannot lock themselves out, and the last active admin stays.
    if (user.id === admin.id && (input.role === 'user' || input.status === 'suspended')) {
      return fail('self_lockout')
    }
    const demotesAdmin = user.isAdmin && (input.role === 'user' || input.status === 'suspended')
    if (demotesAdmin) {
      const [{ n }] = await db
        .from('users as u')
        .join('roles as r', 'r.id', 'u.role_id')
        .where('r.name', 'admin')
        .where('u.status', 'active')
        .count('* as n')
      if (Number(n) <= 1) return fail('last_admin')
    }

    if (input.role && input.role !== (user.role?.name ?? 'user')) {
      const role = await Role.findByOrFail('name', input.role)
      const from = user.role?.name ?? 'user'
      user.roleId = role.id
      await user.save()
      await AuditService.log(ctx, 'admin.user_role_changed', {
        subject: { type: 'user', id: user.id, label: user.email },
        meta: { from, to: input.role },
      })
    }

    if (input.status && input.status !== user.status) {
      const from = user.status
      user.status = input.status
      user.isActive = input.status === 'active'
      await user.save()
      let paused = 0
      if (input.status === 'suspended') {
        // Nothing goes out in the name of a suspended account.
        const running = await Campaign.query().where('user_id', user.id).where('status', 'running')
        for (const campaign of running) await CampaignService.pause(campaign, 'account_suspended')
        paused = running.length
      }
      await AuditService.log(ctx, 'admin.user_status_changed', {
        subject: { type: 'user', id: user.id, label: user.email },
        meta: { from, to: input.status, pausedCampaigns: paused },
      })
    }

    if (input.quota) {
      const before = user.quota ?? {}
      const next: Partial<Quota> = {}
      for (const key of QUOTA_KEYS) {
        const value = input.quota[key]
        if (typeof value === 'number') next[key] = value
      }
      const changed = QUOTA_KEYS.some((k) => (before[k] ?? null) !== (next[k] ?? null))
      if (changed) {
        user.quota = Object.keys(next).length ? next : null
        await user.save()
        await AuditService.log(ctx, 'admin.user_quota_changed', {
          subject: { type: 'user', id: user.id, label: user.email },
          meta: { from: before, to: next },
        })
      }
    }

    await user.load('role')
    return {
      user: {
        id: user.id,
        role: user.role?.name ?? 'user',
        status: user.status,
        quota: user.quota,
      },
    }
  }

  /** Log in as another (non-admin) user; the admin's id stays in the session to come back. */
  async impersonate(ctx: HttpContext) {
    const { auth, session, response, i18n } = ctx
    const admin = auth.getUserOrFail()
    const user = await this.#find(ctx.params.id)
    if (user.id === admin.id || user.isAdmin) {
      session.flash('error', i18n.t('messages.admin.errors.impersonate_admin', {}, 'Not allowed'))
      return response.redirect().back()
    }
    if (user.isSuspended) {
      session.flash('error', i18n.t('messages.admin.errors.impersonate_suspended', {}, 'Suspended'))
      return response.redirect().back()
    }
    await AuditService.log(ctx, 'admin.impersonate_start', {
      subject: { type: 'user', id: user.id, label: user.email },
    })
    await auth.use('web').login(user)
    session.put(IMPERSONATOR_SESSION_KEY, admin.id)
    session.put(LABEL_KEY, { email: admin.email, name: admin.fullName })
    session.flash(
      'success',
      i18n.t('messages.admin.impersonating', { email: user.email }, 'Logged in as user')
    )
    return response.redirect('/app')
  }

  async stopImpersonating(ctx: HttpContext) {
    const { auth, session, response } = ctx
    const adminId = session.get(IMPERSONATOR_SESSION_KEY)
    const admin = adminId ? await User.find(adminId) : null
    if (!admin) return response.redirect('/app')
    if (!admin.role) await admin.load('role')
    const user = auth.user
    await AuditService.log(ctx, 'admin.impersonate_stop', {
      actor: { id: admin.id, email: admin.email },
      subject: user ? { type: 'user', id: user.id, label: user.email } : null,
    })
    session.forget(IMPERSONATOR_SESSION_KEY)
    session.forget(LABEL_KEY)
    // Back as the admin only if they still are one and are not suspended.
    if (!admin.isAdmin || admin.isSuspended) {
      await auth.use('web').logout()
      return response.redirect('/login')
    }
    await auth.use('web').login(admin)
    return response.redirect('/app/admin/users')
  }

  async #find(id: string) {
    if (!UUID.test(String(id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return User.query().where('id', id).preload('role').firstOrFail()
  }
}
