import type { HttpContext } from '@adonisjs/core/http'
import { updateOwnProfiileValidator, updatePasswordValidator } from '#validators/user'

export default class ProfileController {
  async index({ inertia, auth }: HttpContext) {
    return inertia.render('app/profile/index', {
      user: auth.getUserOrFail().serialize(),
    })
  }

  async updateProfile({ request, auth, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(updateOwnProfiileValidator(user.id))

    user.fullName = payload.fullName
    user.email = payload.email
    await user.save()

    session.flash('success', 'Profil berhasil diperbarui')
    return response.redirect().back()
  }

  async updatePassword({ request, auth, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const { currentPassword, password } = await request.validateUsing(updatePasswordValidator)

    await user.validatePassword(currentPassword)

    user.password = password
    await user.save()

    session.flash('success', 'Password berhasil diubah')

    return response.redirect().back()
  }
}
