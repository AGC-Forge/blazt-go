import AuditService from '#services/admin/audit_service'
import AppSettingsService from '#services/admin/app_settings'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import encryption from '@adonisjs/core/services/encryption'
import User from '#models/user'
import OauthProvider from '#models/oauth_provider'

const ALLOWED_PROVIDERS = ['google'] as const
type OAuthProviderName = (typeof ALLOWED_PROVIDERS)[number]

function isAllowedProvider(value: string): value is OAuthProviderName {
  return (ALLOWED_PROVIDERS as readonly string[]).includes(value)
}

export default class OAuthsController {
  async redirect({ params, ally, response }: HttpContext) {
    if (!isAllowedProvider(params.provider)) {
      return response.notFound('Unknown OAuth provider')
    }
    return ally.use(params.provider).redirect()
  }

  async callback(ctx: HttpContext) {
    const { params, ally, auth, response, session, i18n } = ctx
    if (!isAllowedProvider(params.provider)) {
      return response.notFound('Unknown OAuth provider')
    }
    const provider = params.provider
    const social = ally.use(provider)

    if (social.hasError()) {
      session.flash('error', `Failed to authenticate with ${provider}.`)
      return response.redirect('/login')
    }
    if (social.accessDenied()) {
      session.flash('error', `Access was denied by ${provider}.`)
      return response.redirect('/login')
    }
    if (social.stateMisMatch()) {
      session.flash('error', 'Request expired. Please try again.')
      return response.redirect('/login')
    }

    try {
      const socialUser = await social.user()

      // 1) Known identity (provider + provider_id) → sign straight in.
      const existingLink = await OauthProvider.query()
        .where('provider_name', provider)
        .where('provider_id', socialUser.id)
        .preload('user')
        .first()

      if (existingLink) {
        if (existingLink.user.isSuspended) {
          session.flash(
            'error',
            i18n.t('messages.auth.suspended', {}, 'This account is suspended.')
          )
          return response.redirect('/login')
        }
        await auth.use('web').login(existingLink.user)
        await AuditService.log(ctx, 'auth.login', { meta: { provider } })
        return response.redirect().toRoute('app.index')
      }

      // A verified email is required to create or link a local account.
      const email = socialUser.email
      if (!email) {
        session.flash('error', `${provider} did not share an email address.`)
        return response.redirect('/login')
      }

      const emailVerified = socialUser.emailVerificationState === 'verified'
      if (!emailVerified) {
        // Jangan pernah buat/link akun dari email yang belum terverifikasi.
        session.flash(
          'error',
          `Your ${provider} email is not verified. Verify it with ${provider} and try again.`
        )
        return response.redirect('/login')
      }

      // 2) Existing local account → link (email sudah verified, aman).
      //    Kalau belum ada → buat user baru.
      let user = await User.findBy('email', email)

      if (user?.isSuspended) {
        session.flash('error', i18n.t('messages.auth.suspended', {}, 'This account is suspended.'))
        return response.redirect('/login')
      }
      const { registrationOpen } = await AppSettingsService.get()
      if (!user && !registrationOpen) {
        session.flash(
          'error',
          i18n.t('messages.auth.registration_closed', {}, 'Registration is closed.')
        )
        return response.redirect('/login')
      }

      if (user) {
        // Sudah login sebagai user lain? Tolak agar tidak terjadi account takeover via session.
        const currentUser = auth.use('web').user
        if (currentUser && currentUser.id !== user.id) {
          session.flash(
            'error',
            `This ${provider} account belongs to another user. Sign out first.`
          )
          return response.redirect('/login')
        }
      } else {
        // Buat user baru (provisioning). Isi field wajib sesuai model User Anda.
        user = await User.create({
          email,
          emailVerifiedAt: DateTime.now(),
          // password: null / undefined untuk akun social-only
        })
      }

      // 3) Simpan link OAuth + token terenkripsi.
      await OauthProvider.create({
        userId: user.id,
        providerName: provider,
        providerId: socialUser.id,
        accessToken: socialUser.token.token ? encryption.encrypt(socialUser.token.token) : null,
      })

      await auth.use('web').login(user)
      await AuditService.log(ctx, 'auth.login', { meta: { provider } })
      session.flash('success', `Signed in with ${provider}.`)
      return response.redirect().toRoute('app.index')
    } catch (error) {
      // Log supaya bisa di-debug; jangan expose detail ke user.
      console.error(`OAuth callback failed for provider=${provider}`, error)
      session.flash('error', `Failed to sign in with ${provider}.`)
      return response.redirect('/login')
    }
  }

  async unlink({ auth, params, session, response }: HttpContext) {
    if (!isAllowedProvider(params.provider)) {
      return response.notFound('Unknown OAuth provider')
    }
    const user = auth.getUserOrFail()
    const providerName = params.provider

    try {
      const socialAccounts = await OauthProvider.query().where('user_id', user.id)
      const hasLocalPassword = !!user.password && user.password.length > 0

      if (!hasLocalPassword && socialAccounts.length <= 1) {
        session.flash(
          'error',
          `Cannot unlink ${providerName}. You must set a local password or connect another social account first to prevent account lockout.`
        )
        return response.redirect().back()
      }

      const accountToDelete = socialAccounts.find((acc) => acc.providerName === providerName)
      if (!accountToDelete) {
        session.flash('error', `No linked ${providerName} account found.`)
        return response.redirect().back()
      }

      await accountToDelete.delete()
      session.flash('success', `Successfully unlinked your ${providerName} account.`)
      return response.redirect().back()
    } catch (error) {
      console.error(`OAuth unlink failed for provider=${providerName}`, error)
      session.flash('error', 'An error occurred while unlinking the account.')
      return response.redirect().back()
    }
  }
}
