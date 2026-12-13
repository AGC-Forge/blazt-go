import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import AppSettingsService, { DEFAULT_APP_SETTINGS } from '#services/admin/app_settings'
import { client, makeUser } from '#tests/helpers/http'

const lastAudit = (action: string) =>
  db.from('audit_logs').where('action', action).orderBy('id', 'desc').first()

test.group('Auth', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  group.each.teardown(async () => {
    await AppSettingsService.save(DEFAULT_APP_SETTINGS, null)
  })

  test('a successful login is audited', async ({ assert }) => {
    const user = await makeUser()
    const res = await client().login(user.email)
    assert.equal(res.status, 302)
    const row = await lastAudit('auth.login')
    assert.equal(row.actor_id, user.id)
  })

  test('a failed login is audited with the typed email', async ({ assert }) => {
    const user = await makeUser()
    await client().login(user.email, 'wrong-password')
    const row = await lastAudit('auth.login_failed')
    assert.equal(row.actor_email, user.email)
    assert.isNull(row.actor_id)
  })

  test('a suspended user cannot log in', async ({ assert }) => {
    const user = await makeUser('user', { status: 'suspended' })
    const c = client()
    await c.login(user.email)
    const page = await c.get('/app', true)
    assert.equal(page.status, 302)
    assert.equal(page.location, '/login')
    assert.exists(await lastAudit('auth.login_blocked'))
  })

  test('suspending a signed-in user signs them out on the next request', async ({ assert }) => {
    const user = await makeUser()
    const c = client()
    await c.login(user.email)
    assert.equal((await c.get('/app', true)).status, 200)
    user.status = 'suspended'
    await user.save()
    const page = await c.get('/app', true)
    assert.equal(page.location, '/login')
  })

  test('sign up is closed when the admin turns registration off', async ({ assert }) => {
    await AppSettingsService.save({ ...DEFAULT_APP_SETTINGS, registrationOpen: false }, null)
    const c = client()
    await c.visit()
    const res = await c.get('/signup', true)
    assert.equal(res.status, 302)
    assert.equal(res.location, '/login')
  })

  test('maintenance mode shows the maintenance page to users but not admins', async ({
    assert,
  }) => {
    await AppSettingsService.save(
      { ...DEFAULT_APP_SETTINGS, maintenance: true, maintenanceMessage: 'Back soon' },
      null
    )
    const user = client()
    await user.login((await makeUser()).email)
    const blocked = await user.get('/app', true)
    assert.equal(blocked.status, 503)
    assert.equal(blocked.body.component, 'errors/maintenance')
    assert.equal(blocked.body.props.message, 'Back soon')

    const admin = client()
    await admin.login((await makeUser('admin')).email)
    assert.equal((await admin.get('/app', true)).status, 200)
  })
})
