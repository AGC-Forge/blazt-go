import User from '#models/user'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import AppSettingsService from '#services/admin/app_settings'
import AuditService from '#services/admin/audit_service'

export default class NewAccountController {
  async create({ inertia, session, response, i18n }: HttpContext) {
    const { registrationOpen } = await AppSettingsService.get()
    if (!registrationOpen) {
      session.flash(
        'error',
        i18n.t('messages.auth.registration_closed', {}, 'Registration is closed.')
      )
      return response.redirect('/login')
    }
    return inertia.render('auth/signup', {})
  }

  async store(ctx: HttpContext) {
    const { request, response, auth, session, i18n } = ctx
    const { registrationOpen } = await AppSettingsService.get()
    if (!registrationOpen) {
      session.flash(
        'error',
        i18n.t('messages.auth.registration_closed', {}, 'Registration is closed.')
      )
      return response.redirect('/login')
    }
    const { fullName, email, password } = await request.validateUsing(signupValidator)
    const user = await User.create({ fullName, email, password })

    await auth.use('web').login(user)
    await AuditService.log(ctx, 'auth.signup', {
      subject: { type: 'user', id: user.id, label: email },
    })
    response.redirect().toRoute('app.index')
  }
}
