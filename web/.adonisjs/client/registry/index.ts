/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'new_account.create': {
    methods: ["GET","HEAD"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['new_account.create']['types'],
  },
  'new_account.store': {
    methods: ["POST"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['new_account.store']['types'],
  },
  'session.create': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.create']['types'],
  },
  'session.store': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.store']['types'],
  },
  'password.forgot': {
    methods: ["GET","HEAD"],
    pattern: '/forgot-password',
    tokens: [[0,"forgot-password"]],
    types: placeholder as Registry['password.forgot']['types'],
  },
  'password.email': {
    methods: ["POST"],
    pattern: '/forgot-password',
    tokens: [[0,"forgot-password"]],
    types: placeholder as Registry['password.email']['types'],
  },
  'password.reset': {
    methods: ["GET","HEAD"],
    pattern: '/reset-password/:token',
    tokens: [[0,"reset-password"],[1,"token"]],
    types: placeholder as Registry['password.reset']['types'],
  },
  'password.update': {
    methods: ["POST"],
    pattern: '/reset-password',
    tokens: [[0,"reset-password"]],
    types: placeholder as Registry['password.update']['types'],
  },
  'oauth.redirect': {
    methods: ["GET","HEAD"],
    pattern: '/oauth/:provider/redirect',
    tokens: [[0,"oauth"],[1,"provider"],[0,"redirect"]],
    types: placeholder as Registry['oauth.redirect']['types'],
  },
  'oauth.callback': {
    methods: ["GET","HEAD"],
    pattern: '/oauth/:provider/callback',
    tokens: [[0,"oauth"],[1,"provider"],[0,"callback"]],
    types: placeholder as Registry['oauth.callback']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'email.notice': {
    methods: ["GET","HEAD"],
    pattern: '/verify-email',
    tokens: [[0,"verify-email"]],
    types: placeholder as Registry['email.notice']['types'],
  },
  'email.resend': {
    methods: ["POST"],
    pattern: '/verify-email/resend',
    tokens: [[0,"verify-email"],[0,"resend"]],
    types: placeholder as Registry['email.resend']['types'],
  },
  'email.verify': {
    methods: ["GET","HEAD"],
    pattern: '/verify-email/:token',
    tokens: [[0,"verify-email"],[1,"token"]],
    types: placeholder as Registry['email.verify']['types'],
  },
  'app.index': {
    methods: ["GET","HEAD"],
    pattern: '/app',
    tokens: [[0,"app"]],
    types: placeholder as Registry['app.index']['types'],
  },
  'app.devices': {
    methods: ["GET","HEAD"],
    pattern: '/app/devices',
    tokens: [[0,"app"],[0,"devices"]],
    types: placeholder as Registry['app.devices']['types'],
  },
  'app.settings': {
    methods: ["GET","HEAD"],
    pattern: '/app/settings',
    tokens: [[0,"app"],[0,"settings"]],
    types: placeholder as Registry['app.settings']['types'],
  },
  'app.profile': {
    methods: ["GET","HEAD"],
    pattern: '/app/profile',
    tokens: [[0,"app"],[0,"profile"]],
    types: placeholder as Registry['app.profile']['types'],
  },
  'app.sender': {
    methods: ["GET","HEAD"],
    pattern: '/app/sender',
    tokens: [[0,"app"],[0,"sender"]],
    types: placeholder as Registry['app.sender']['types'],
  },
  'app.tools': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools',
    tokens: [[0,"app"],[0,"tools"]],
    types: placeholder as Registry['app.tools']['types'],
  },
  'realtime.token': {
    methods: ["GET","HEAD"],
    pattern: '/app/realtime/token',
    tokens: [[0,"app"],[0,"realtime"],[0,"token"]],
    types: placeholder as Registry['realtime.token']['types'],
  },
  'realtime.subscribe': {
    methods: ["POST"],
    pattern: '/app/realtime/subscribe',
    tokens: [[0,"app"],[0,"realtime"],[0,"subscribe"]],
    types: placeholder as Registry['realtime.subscribe']['types'],
  },
  'admin.index': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin',
    tokens: [[0,"app"],[0,"admin"]],
    types: placeholder as Registry['admin.index']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
