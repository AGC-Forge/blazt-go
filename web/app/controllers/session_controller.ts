import User from '#models/user'
import { loginValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import AuditService, { IMPERSONATOR_SESSION_KEY } from '#services/admin/audit_service'

export default class SessionController {
  async create({ inertia }: HttpContext) {
    return inertia.render('auth/login', {})
  }

  async store(ctx: HttpContext) {
    const { request, auth, response, session, i18n } = ctx
    const { email, password } = await request.validateUsing(loginValidator)
    let user: User
    try {
      user = await User.verifyCredentials(email, password)
    } catch (error) {
      await AuditService.log(ctx, 'auth.login_failed', { actor: { id: null, email } })
      throw error
    }

    if (user.isSuspended) {
      await AuditService.log(ctx, 'auth.login_blocked', {
        actor: { id: user.id, email: user.email },
      })
      session.flash('error', i18n.t('messages.auth.suspended', {}, 'This account is suspended.'))
      return response.redirect().back()
    }

    await auth.use('web').login(user)
    user.lastLoginAt = DateTime.now()
    await user.save()
    await AuditService.log(ctx, 'auth.login')
    response.redirect().toRoute('app.index')
  }

  async destroy(ctx: HttpContext) {
    const { auth, response, session } = ctx
    await AuditService.log(ctx, 'auth.logout')
    await auth.use('web').logout()
    session.forget(IMPERSONATOR_SESSION_KEY)
    response.redirect().toRoute('session.create')
  }
}
