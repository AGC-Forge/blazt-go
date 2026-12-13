import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { client, makeUser } from '#tests/helpers/http'

test.group('Admin', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('regular users cannot open admin endpoints', async ({ assert }) => {
    const c = client()
    await c.login((await makeUser()).email)
    for (const path of [
      '/app/admin/users/list',
      '/app/admin/audit-logs/list',
      '/app/admin/system/status',
    ]) {
      assert.notEqual((await c.get(path)).status, 200, path)
    }
  })

  test('an admin cannot demote or suspend themselves', async ({ assert }) => {
    const admin = await makeUser('admin')
    const c = client()
    await c.login(admin.email)
    const demote = await c.patch(`/app/admin/users/${admin.id}`, { role: 'user' })
    assert.equal(demote.status, 422)
    assert.equal(demote.body.code, 'self_lockout')
    const suspend = await c.patch(`/app/admin/users/${admin.id}`, { status: 'suspended' })
    assert.equal(suspend.body.code, 'self_lockout')
  })

  test('changing role, status and quota is audited', async ({ assert }) => {
    const c = client()
    await c.login((await makeUser('admin')).email)
    const user = await makeUser()
    const res = await c.patch(`/app/admin/users/${user.id}`, {
      status: 'suspended',
      quota: { contacts: 10 },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.status, 'suspended')
    assert.deepEqual(res.body.user.quota, { contacts: 10 })
    const actions = await db.from('audit_logs').where('subject_id', user.id).select('action')
    assert.sameMembers(
      actions.map((a) => a.action),
      ['admin.user_status_changed', 'admin.user_quota_changed']
    )
  })

  test('impersonation logs in as the user and records the admin', async ({ assert }) => {
    const admin = await makeUser('admin')
    const user = await makeUser()
    const c = client()
    await c.login(admin.email)
    await c.post(`/app/admin/users/${user.id}/impersonate`, {}, true)

    const page = await c.get('/app', true)
    assert.equal(page.body.props.user.email, user.email)
    assert.equal(page.body.props.impersonator.email, admin.email)
    assert.notEqual((await c.get('/app/admin/users/list')).status, 200)

    await c.post('/app/tools/contacts/groups', { name: 'made while impersonating' })
    const made = await db.from('contact_groups').where('user_id', user.id).firstOrFail()
    await c.del(`/app/tools/contacts/groups/${made.id}`)
    const row = await db.from('audit_logs').where('action', 'contact_group.deleted').firstOrFail()
    assert.equal(row.actor_id, user.id)
    assert.equal(row.impersonator_id, admin.id)

    await c.post('/impersonate/stop', {}, true)
    const back = await c.get('/app', true)
    assert.equal(back.body.props.user.email, admin.email)
    assert.isNull(back.body.props.impersonator)
  })

  test('another admin cannot be impersonated', async ({ assert }) => {
    const c = client()
    await c.login((await makeUser('admin')).email)
    const other = await makeUser('admin')
    await c.post(`/app/admin/users/${other.id}/impersonate`, {}, true)
    const page = await c.get('/app', true)
    assert.notEqual(page.body.props.user.email, other.email)
    assert.equal(
      await db
        .from('audit_logs')
        .where('action', 'admin.impersonate_start')
        .count('* as n')
        .then((r) => Number(r[0].n)),
      0
    )
  })
})
