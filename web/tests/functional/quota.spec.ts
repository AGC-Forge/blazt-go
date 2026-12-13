import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import AppSettingsService, { DEFAULT_APP_SETTINGS } from '#services/admin/app_settings'
import QuotaService, { QuotaError } from '#services/admin/quota_service'
import CampaignService from '#services/sender/campaign_service'
import db from '@adonisjs/lucid/services/db'
import { client, makeUser } from '#tests/helpers/http'

test.group('Quotas and sending rules', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  group.each.teardown(async () => {
    await AppSettingsService.save(DEFAULT_APP_SETTINGS, null)
  })

  test('the contact quota stops new contacts at the limit', async ({ assert }) => {
    const user = await makeUser('user', { quota: { contacts: 2 } })
    const c = client()
    await c.login(user.email)
    const codes = []
    for (const phone of ['628111000701', '628111000702', '628111000703']) {
      codes.push((await c.post('/app/tools/contacts', { phone, country: 'ID' })).status)
    }
    assert.deepEqual(codes, [201, 201, 422])
  })

  test('a per-user override wins over the default; 0 means unlimited', async ({ assert }) => {
    await AppSettingsService.save(
      { ...DEFAULT_APP_SETTINGS, quota: { ...DEFAULT_APP_SETTINGS.quota, devices: 1 } },
      null
    )
    const limited = await makeUser()
    await assert.rejects(() => QuotaService.assert(limited, 'devices', 2), QuotaError)
    const unlimited = await makeUser('user', { quota: { devices: 0 } })
    await QuotaService.assert(unlimited, 'devices', 500)
  })

  test('admins are never limited', async () => {
    await AppSettingsService.save(
      { ...DEFAULT_APP_SETTINGS, quota: { ...DEFAULT_APP_SETTINGS.quota, devices: 1 } },
      null
    )
    const admin = await makeUser('admin')
    await admin.load('role')
    await QuotaService.assert(admin, 'devices', 50)
  })

  test('users cannot set a pause below the admin minimum', async ({ assert }) => {
    await AppSettingsService.save({ ...DEFAULT_APP_SETTINGS, minIntervalSeconds: 10 }, null)
    const c = client()
    await c.login((await makeUser()).email)
    const page = await c.get('/app/settings', true)
    const sender = page.body.props.sender
    const low = await c.put('/app/settings/sender', { ...sender, intervalMin: 5, intervalMax: 8 })
    assert.equal(low.status, 422)
    const ok = await c.put('/app/settings/sender', { ...sender, intervalMin: 10, intervalMax: 15 })
    assert.equal(ok.status, 200)
  })

  test('STOP opts a contact out, other words do not', async ({ assert }) => {
    const user = await makeUser()
    await db.table('contacts').insert({
      user_id: user.id,
      phone_e164: '+6281234567890',
      name: 'Budi',
      created_at: new Date(),
      updated_at: new Date(),
    })
    assert.isFalse(await CampaignService.optOut(user.id, '+6281234567890', 'halo, stop dulu ya'))
    assert.isTrue(await CampaignService.optOut(user.id, '+6281234567890', ' stop '))
    const row = await db.from('contacts').where('user_id', user.id).firstOrFail()
    assert.isTrue(row.opted_out)
  })
})
