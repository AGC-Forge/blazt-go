import { test } from '@japa/runner'
import env from '#start/env'

const BASE = `http://${env.get('HOST')}:${env.get('PORT')}`

test.group('Webhooks', () => {
  test('a WAHA webhook for an unknown device is rejected', async ({ assert }) => {
    const res = await fetch(`${BASE}/webhooks/waha/00000000-0000-4000-8000-000000000000`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-webhook-hmac': 'bad' },
      body: JSON.stringify({ event: 'message' }),
    })
    assert.include([401, 404], res.status)
  })

  test('a Meta webhook with a bad signature is rejected', async ({ assert }) => {
    const res = await fetch(`${BASE}/webhooks/meta`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=bad' },
      body: JSON.stringify({ object: 'whatsapp_business_account', entry: [] }),
    })
    assert.include([401, 403, 404], res.status)
  })
})
