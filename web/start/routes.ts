/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'
import { authThrottle } from '#start/limiter'

router.on('/').renderInertia('home', {}).as('home')

router
  .group(() => {
    router.get('signup', [controllers.NewAccount, 'create'])
    router.post('signup', [controllers.NewAccount, 'store']).use(authThrottle)

    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store']).use(authThrottle)

    router.get('forgot-password', [controllers.Auth, 'forgotPassword']).as('password.forgot')
    router
      .post('forgot-password', [controllers.Auth, 'sendResetLink'])
      .as('password.email')
      .use(authThrottle)
    router.get('reset-password/:token', [controllers.Auth, 'resetPassword']).as('password.reset')
    router
      .post('reset-password', [controllers.Auth, 'updatePassword'])
      .as('password.update')
      .use(authThrottle)
  })
  .use(middleware.guest())

router
  .group(() => {
    router.get(':provider/redirect', [controllers.OAuths, 'redirect']).as('oauth.redirect')
    router.get(':provider/callback', [controllers.OAuths, 'callback']).as('oauth.callback')
  })
  .prefix('oauth')
  .use(middleware.guest())

router
  .group(() => {
    router.post('logout', [controllers.Session, 'destroy'])
    router.get('verify-email', [controllers.Auth, 'verificationNotice']).as('email.notice')
    router.post('verify-email/resend', [controllers.Auth, 'resendVerification']).as('email.resend')
  })
  .use(middleware.auth())

router.get('verify-email/:token', [controllers.Auth, 'verifyEmail']).as('email.verify')

router
  .group(() => {
    router.get('app', [controllers.app.Dashboard, 'index']).as('app.index')
    router.get('app/devices', [controllers.app.Devices, 'index']).as('app.devices')
    router.get('app/settings', [controllers.app.Settings, 'index']).as('app.settings')
    router.get('app/profile', [controllers.app.Profile, 'index']).as('app.profile')
    router.get('app/sender', [controllers.app.Senders, 'index']).as('app.sender')
    router.get('app/tools', [controllers.app.Tools, 'index']).as('app.tools')

    router.get('app/realtime/token', [controllers.app.Realtime, 'token']).as('realtime.token')
    router
      .post('app/realtime/subscribe', [controllers.app.Realtime, 'subscribe'])
      .as('realtime.subscribe')
  })
  .use([middleware.auth(), middleware.verified()])

router
  .group(() => {
    router.get('/', [controllers.admin.Admin, 'index']).as('admin.index')
  })
  .prefix('app/admin')
  .use([middleware.auth(), middleware.verified(), middleware.admin()])
