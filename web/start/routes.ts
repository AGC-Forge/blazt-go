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
import db from '@adonisjs/lucid/services/db'
import AppSettingsService from '#services/admin/app_settings'
import { apiThrottle, authThrottle, heavyThrottle, webhookThrottle } from '#start/limiter'

// Landing page (SSR). The sign-up button follows the admin's registration switch.
router
  .get('/', async ({ inertia }) => {
    const { registrationOpen } = await AppSettingsService.get()
    return inertia.render('home', { registrationOpen })
  })
  .as('home')

// Liveness for docker/nginx: the process answers and Postgres is reachable.
router
  .get('health', async ({ response }) => {
    try {
      await db.rawQuery('select 1')
      return { ok: true }
    } catch {
      return response.serviceUnavailable({ ok: false })
    }
  })
  .as('health')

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
    router
      .post('impersonate/stop', [controllers.admin.Users, 'stopImpersonating'])
      .as('impersonate.stop')
    router.get('verify-email', [controllers.Auth, 'verificationNotice']).as('email.notice')
    router.post('verify-email/resend', [controllers.Auth, 'resendVerification']).as('email.resend')
  })
  .use(middleware.auth())

// Provider webhooks: no session, verified by signature, CSRF-exempt (config/shield.ts).
router
  .group(() => {
    router
      .post('waha/:channelId', [controllers.webhooks.WahaWebhooks, 'handle'])
      .as('webhooks.waha')
    router.get('meta', [controllers.webhooks.MetaWebhooks, 'verify']).as('webhooks.meta.verify')
    router
      .post('meta', [controllers.webhooks.MetaWebhooks, 'handle'])
      .as('webhooks.meta')
      .use(webhookThrottle)
  })
  .prefix('webhooks')

router.get('verify-email/:token', [controllers.Auth, 'verifyEmail']).as('email.verify')

router
  .group(() => {
    router.get('app', [controllers.app.Dashboard, 'index']).as('app.index')
    router.get('app/devices', [controllers.app.Devices, 'index']).as('app.devices')
    router
      .post('app/devices', [controllers.app.Devices, 'store'])
      .as('devices.store')
      .use(heavyThrottle)
    router.patch('app/devices/:id', [controllers.app.Devices, 'update']).as('devices.update')
    router.delete('app/devices/:id', [controllers.app.Devices, 'destroy']).as('devices.destroy')
    router.get('app/devices/:id/qr', [controllers.app.Devices, 'qr']).as('devices.qr')
    router
      .post('app/devices/:id/pairing-code', [controllers.app.Devices, 'pairingCode'])
      .as('devices.pairingCode')
    router
      .post('app/devices/:id/sync', [controllers.app.Devices, 'sync'])
      .as('devices.sync')
      .use(heavyThrottle)
    router
      .post('app/devices/:id/reconnect', [controllers.app.Devices, 'reconnect'])
      .as('devices.reconnect')
    router
      .post('app/devices/:id/restart', [controllers.app.Devices, 'restart'])
      .as('devices.restart')
    router.post('app/devices/:id/logout', [controllers.app.Devices, 'logout']).as('devices.logout')
    router.get('app/history', [controllers.app.History, 'index']).as('app.history')
    router.get('app/history/search', [controllers.app.History, 'search']).as('history.search')
    router
      .get('app/history/export', [controllers.app.History, 'export'])
      .as('history.export')
      .use(heavyThrottle)
    router.get('app/settings', [controllers.app.Settings, 'index']).as('app.settings')
    router
      .put('app/settings/sender', [controllers.app.Settings, 'updateSender'])
      .as('settings.sender')
    router.get('app/profile', [controllers.app.Profile, 'index']).as('app.profile')
    router.put('/profile', [controllers.app.Profile, 'updateProfile']).as('profile.update')
    router
      .put('/profile/password', [controllers.app.Profile, 'updatePassword'])
      .as('profile.password')

    router.get('app/sender', [controllers.app.Senders, 'index']).as('app.sender')
    router
      .group(() => {
        const S = controllers.app.Senders
        router.post('audience', [S, 'audience']).as('sender.audience')
        router.post('campaigns', [S, 'store']).as('sender.store').use(heavyThrottle)
        router.get('campaigns/:id/recipients', [S, 'recipients']).as('sender.recipients')
        router.post('campaigns/:id/pause', [S, 'pause']).as('sender.pause')
        router.post('campaigns/:id/resume', [S, 'resume']).as('sender.resume')
        router.post('campaigns/:id/stop', [S, 'stop']).as('sender.stop')
        router.delete('campaigns/:id', [S, 'destroy']).as('sender.destroy')
      })
      .prefix('app/sender')
    router.get('app/tools', [controllers.app.Tools, 'index']).as('app.tools')

    router
      .group(() => {
        router.get('/', [controllers.app.Contacts, 'index']).as('contacts.index')
        router.post('/', [controllers.app.Contacts, 'store']).as('contacts.store')
        router.post('bulk', [controllers.app.Contacts, 'bulk']).as('contacts.bulk')
        router
          .post('imports', [controllers.app.Contacts, 'storeImport'])
          .as('contacts.imports.store')
          .use(heavyThrottle)
        router
          .get('imports/:id', [controllers.app.Contacts, 'showImport'])
          .as('contacts.imports.show')
        router.post('groups', [controllers.app.Contacts, 'storeGroup']).as('contacts.groups.store')
        router
          .patch('groups/:id', [controllers.app.Contacts, 'updateGroup'])
          .as('contacts.groups.update')
        router
          .delete('groups/:id', [controllers.app.Contacts, 'destroyGroup'])
          .as('contacts.groups.destroy')
        router.patch(':id', [controllers.app.Contacts, 'update']).as('contacts.update')
        router.delete(':id', [controllers.app.Contacts, 'destroy']).as('contacts.destroy')
      })
      .prefix('app/tools/contacts')

    router
      .group(() => {
        router.get('/', [controllers.app.Validator, 'index']).as('validator.index')
        router.post('estimate', [controllers.app.Validator, 'estimate']).as('validator.estimate')
        router
          .post('runs', [controllers.app.Validator, 'store'])
          .as('validator.store')
          .use(heavyThrottle)
        router
          .get('runs/:id/results', [controllers.app.Validator, 'results'])
          .as('validator.results')
        router
          .get('runs/:id/export', [controllers.app.Validator, 'export'])
          .as('validator.export')
          .use(heavyThrottle)
        router.post('runs/:id/cancel', [controllers.app.Validator, 'cancel']).as('validator.cancel')
        router.post('runs/:id/resume', [controllers.app.Validator, 'resume']).as('validator.resume')
        router
          .post('runs/:id/save-active', [controllers.app.Validator, 'saveActive'])
          .as('validator.saveActive')
        router.delete('runs/:id', [controllers.app.Validator, 'destroy']).as('validator.destroy')
      })
      .prefix('app/tools/validator')

    router
      .group(() => {
        const T = controllers.app.Templates
        router.get('/', [T, 'index']).as('templates.index')
        router.post('/', [T, 'store']).as('templates.store')
        router
          .post('uploads', [T, 'createUpload'])
          .as('templates.uploads.create')
          .use(heavyThrottle)
        router.post('uploads/:id/complete', [T, 'completeUpload']).as('templates.uploads.complete')
        router.post('waba/sync', [T, 'syncWaba']).as('templates.waba.sync').use(heavyThrottle)
        router.post('groups', [T, 'storeGroup']).as('templates.groups.store')
        router.patch('groups/:id', [T, 'updateGroup']).as('templates.groups.update')
        router.delete('groups/:id', [T, 'destroyGroup']).as('templates.groups.destroy')
        router.post(':id/duplicate', [T, 'duplicate']).as('templates.duplicate')
        router.patch(':id', [T, 'update']).as('templates.update')
        router.delete(':id', [T, 'destroy']).as('templates.destroy')
      })
      .prefix('app/tools/templates')

    router
      .group(() => {
        router.get('/', [controllers.app.NumberGenerators, 'index']).as('number-generator.index')
        router
          .post('/', [controllers.app.NumberGenerators, 'generate'])
          .as('number-generator.generate')
      })
      .prefix('app/tools/number-generator')

    router.get('app/realtime/token', [controllers.app.Realtime, 'token']).as('realtime.token')
    router
      .post('app/realtime/subscribe', [controllers.app.Realtime, 'subscribe'])
      .as('realtime.subscribe')
  })
  .use([middleware.auth(), middleware.verified(), middleware.maintenance(), apiThrottle])

router
  .group(() => {
    router.get('/', [controllers.admin.Admin, 'index']).as('admin.index')
    router.get('users', [controllers.admin.Users, 'index']).as('admin.users')
    router.get('users/list', [controllers.admin.Users, 'list']).as('admin.users.list')
    router.patch('users/:id', [controllers.admin.Users, 'update']).as('admin.users.update')
    router
      .post('users/:id/impersonate', [controllers.admin.Users, 'impersonate'])
      .as('admin.users.impersonate')
    router.get('audit-logs', [controllers.admin.AuditLogs, 'index']).as('admin.audit')
    router.get('audit-logs/list', [controllers.admin.AuditLogs, 'list']).as('admin.audit.list')
    router.get('settings', [controllers.admin.AppSettings, 'index']).as('admin.settings')
    router.put('settings', [controllers.admin.AppSettings, 'update']).as('admin.settings.update')
    router.get('system', [controllers.admin.System, 'index']).as('admin.system')
    router.get('system/status', [controllers.admin.System, 'status']).as('admin.system.status')
  })
  .prefix('app/admin')
  .use([middleware.auth(), middleware.verified(), middleware.admin()])
