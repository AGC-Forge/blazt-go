import env from '#start/env'
import Role, { ROLES } from '#models/role'
import User from '#models/user'
import { DateTime } from 'luxon'

const BASE = `http://${env.get('HOST')}:${env.get('PORT')}`
export const PASSWORD = 'Test-Password-123!'

export type Res = { status: number; body: any; location: string | null }

/** A tiny cookie-jar client: sessions, the XSRF token and Inertia headers. */
export function client() {
  const jar = new Map<string, string>()
  let version = ''
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
  const xsrf = () => decodeURIComponent(jar.get('XSRF-TOKEN') ?? '')

  async function call(
    method: string,
    path: string,
    opts: { body?: unknown; inertia?: boolean } = {}
  ): Promise<Res> {
    const headers: Record<string, string> = { cookie: cookie(), accept: 'application/json' }
    if (opts.inertia)
      Object.assign(headers, {
        'x-inertia': 'true',
        'x-inertia-version': version,
        'accept': 'text/html',
      })
    if (method !== 'GET')
      Object.assign(headers, { 'content-type': 'application/json', 'x-xsrf-token': xsrf() })
    const res = await fetch(BASE + path, {
      method,
      headers,
      redirect: 'manual',
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    })
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';')
      const i = kv.indexOf('=')
      jar.set(kv.slice(0, i), kv.slice(i + 1))
    }
    const text = await res.text()
    let body: any = text
    try {
      body = JSON.parse(text)
    } catch {}
    return { status: res.status, body, location: res.headers.get('location') }
  }

  return {
    get: (path: string, inertia = false) => call('GET', path, { inertia }),
    post: (path: string, body: unknown = {}, inertia = false) =>
      call('POST', path, { body, inertia }),
    patch: (path: string, body: unknown = {}) => call('PATCH', path, { body }),
    put: (path: string, body: unknown = {}) => call('PUT', path, { body }),
    del: (path: string) => call('DELETE', path, {}),
    /** Opens the login page (session + XSRF cookies, Inertia version), then signs in. */
    async login(email: string, password = PASSWORD) {
      const page = await call('GET', '/login', {})
      const match = String(page.body).match(/"version":"([^"]*)"/)
      version = match?.[1] ?? ''
      return call('POST', '/login', { body: { email, password }, inertia: true })
    },
    async visit() {
      const page = await call('GET', '/login', {})
      version = String(page.body).match(/"version":"([^"]*)"/)?.[1] ?? ''
    },
  }
}

export async function seedRoles() {
  for (const { name, level } of Object.values(ROLES)) {
    await Role.updateOrCreate({ name }, { name, level })
  }
}

let counter = 0
export async function makeUser(role: 'admin' | 'user' = 'user', over: Partial<User> = {}) {
  await seedRoles()
  const r = await Role.findByOrFail('name', role)
  counter++
  return User.create({
    fullName: `${role} ${counter}`,
    email: `${role}${counter}-${Date.now()}@example.test`,
    password: PASSWORD,
    roleId: r.id,
    emailVerifiedAt: DateTime.now(),
    ...over,
  })
}
