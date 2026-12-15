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
  'health': {
    methods: ["GET","HEAD"],
    pattern: '/health',
    tokens: [[0,"health"]],
    types: placeholder as Registry['health']['types'],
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
  'impersonate.stop': {
    methods: ["POST"],
    pattern: '/impersonate/stop',
    tokens: [[0,"impersonate"],[0,"stop"]],
    types: placeholder as Registry['impersonate.stop']['types'],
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
  'webhooks.waha': {
    methods: ["POST"],
    pattern: '/webhooks/waha/:channelId',
    tokens: [[0,"webhooks"],[0,"waha"],[1,"channelId"]],
    types: placeholder as Registry['webhooks.waha']['types'],
  },
  'webhooks.meta.verify': {
    methods: ["GET","HEAD"],
    pattern: '/webhooks/meta',
    tokens: [[0,"webhooks"],[0,"meta"]],
    types: placeholder as Registry['webhooks.meta.verify']['types'],
  },
  'webhooks.meta': {
    methods: ["POST"],
    pattern: '/webhooks/meta',
    tokens: [[0,"webhooks"],[0,"meta"]],
    types: placeholder as Registry['webhooks.meta']['types'],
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
  'devices.store': {
    methods: ["POST"],
    pattern: '/app/devices',
    tokens: [[0,"app"],[0,"devices"]],
    types: placeholder as Registry['devices.store']['types'],
  },
  'devices.update': {
    methods: ["PATCH"],
    pattern: '/app/devices/:id',
    tokens: [[0,"app"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.update']['types'],
  },
  'devices.destroy': {
    methods: ["DELETE"],
    pattern: '/app/devices/:id',
    tokens: [[0,"app"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.destroy']['types'],
  },
  'devices.qr': {
    methods: ["GET","HEAD"],
    pattern: '/app/devices/:id/qr',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"qr"]],
    types: placeholder as Registry['devices.qr']['types'],
  },
  'devices.pairingCode': {
    methods: ["POST"],
    pattern: '/app/devices/:id/pairing-code',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"pairing-code"]],
    types: placeholder as Registry['devices.pairingCode']['types'],
  },
  'devices.sync': {
    methods: ["POST"],
    pattern: '/app/devices/:id/sync',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"sync"]],
    types: placeholder as Registry['devices.sync']['types'],
  },
  'devices.reconnect': {
    methods: ["POST"],
    pattern: '/app/devices/:id/reconnect',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"reconnect"]],
    types: placeholder as Registry['devices.reconnect']['types'],
  },
  'devices.restart': {
    methods: ["POST"],
    pattern: '/app/devices/:id/restart',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"restart"]],
    types: placeholder as Registry['devices.restart']['types'],
  },
  'devices.logout': {
    methods: ["POST"],
    pattern: '/app/devices/:id/logout',
    tokens: [[0,"app"],[0,"devices"],[1,"id"],[0,"logout"]],
    types: placeholder as Registry['devices.logout']['types'],
  },
  'app.history': {
    methods: ["GET","HEAD"],
    pattern: '/app/history',
    tokens: [[0,"app"],[0,"history"]],
    types: placeholder as Registry['app.history']['types'],
  },
  'history.search': {
    methods: ["GET","HEAD"],
    pattern: '/app/history/search',
    tokens: [[0,"app"],[0,"history"],[0,"search"]],
    types: placeholder as Registry['history.search']['types'],
  },
  'history.export': {
    methods: ["GET","HEAD"],
    pattern: '/app/history/export',
    tokens: [[0,"app"],[0,"history"],[0,"export"]],
    types: placeholder as Registry['history.export']['types'],
  },
  'app.settings': {
    methods: ["GET","HEAD"],
    pattern: '/app/settings',
    tokens: [[0,"app"],[0,"settings"]],
    types: placeholder as Registry['app.settings']['types'],
  },
  'settings.sender': {
    methods: ["PUT"],
    pattern: '/app/settings/sender',
    tokens: [[0,"app"],[0,"settings"],[0,"sender"]],
    types: placeholder as Registry['settings.sender']['types'],
  },
  'app.profile': {
    methods: ["GET","HEAD"],
    pattern: '/app/profile',
    tokens: [[0,"app"],[0,"profile"]],
    types: placeholder as Registry['app.profile']['types'],
  },
  'profile.update': {
    methods: ["PUT"],
    pattern: '/profile',
    tokens: [[0,"profile"]],
    types: placeholder as Registry['profile.update']['types'],
  },
  'profile.password': {
    methods: ["PUT"],
    pattern: '/profile/password',
    tokens: [[0,"profile"],[0,"password"]],
    types: placeholder as Registry['profile.password']['types'],
  },
  'app.sender': {
    methods: ["GET","HEAD"],
    pattern: '/app/sender',
    tokens: [[0,"app"],[0,"sender"]],
    types: placeholder as Registry['app.sender']['types'],
  },
  'sender.audience': {
    methods: ["POST"],
    pattern: '/app/sender/audience',
    tokens: [[0,"app"],[0,"sender"],[0,"audience"]],
    types: placeholder as Registry['sender.audience']['types'],
  },
  'sender.store': {
    methods: ["POST"],
    pattern: '/app/sender/campaigns',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"]],
    types: placeholder as Registry['sender.store']['types'],
  },
  'sender.recipients': {
    methods: ["GET","HEAD"],
    pattern: '/app/sender/campaigns/:id/recipients',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"],[1,"id"],[0,"recipients"]],
    types: placeholder as Registry['sender.recipients']['types'],
  },
  'sender.pause': {
    methods: ["POST"],
    pattern: '/app/sender/campaigns/:id/pause',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"],[1,"id"],[0,"pause"]],
    types: placeholder as Registry['sender.pause']['types'],
  },
  'sender.resume': {
    methods: ["POST"],
    pattern: '/app/sender/campaigns/:id/resume',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"],[1,"id"],[0,"resume"]],
    types: placeholder as Registry['sender.resume']['types'],
  },
  'sender.stop': {
    methods: ["POST"],
    pattern: '/app/sender/campaigns/:id/stop',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"],[1,"id"],[0,"stop"]],
    types: placeholder as Registry['sender.stop']['types'],
  },
  'sender.destroy': {
    methods: ["DELETE"],
    pattern: '/app/sender/campaigns/:id',
    tokens: [[0,"app"],[0,"sender"],[0,"campaigns"],[1,"id"]],
    types: placeholder as Registry['sender.destroy']['types'],
  },
  'app.tools': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools',
    tokens: [[0,"app"],[0,"tools"]],
    types: placeholder as Registry['app.tools']['types'],
  },
  'contacts.index': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/contacts',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"]],
    types: placeholder as Registry['contacts.index']['types'],
  },
  'contacts.store': {
    methods: ["POST"],
    pattern: '/app/tools/contacts',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"]],
    types: placeholder as Registry['contacts.store']['types'],
  },
  'contacts.bulk': {
    methods: ["POST"],
    pattern: '/app/tools/contacts/bulk',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"bulk"]],
    types: placeholder as Registry['contacts.bulk']['types'],
  },
  'contacts.imports.store': {
    methods: ["POST"],
    pattern: '/app/tools/contacts/imports',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"imports"]],
    types: placeholder as Registry['contacts.imports.store']['types'],
  },
  'contacts.imports.show': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/contacts/imports/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"imports"],[1,"id"]],
    types: placeholder as Registry['contacts.imports.show']['types'],
  },
  'contacts.groups.store': {
    methods: ["POST"],
    pattern: '/app/tools/contacts/groups',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"groups"]],
    types: placeholder as Registry['contacts.groups.store']['types'],
  },
  'contacts.groups.update': {
    methods: ["PATCH"],
    pattern: '/app/tools/contacts/groups/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['contacts.groups.update']['types'],
  },
  'contacts.groups.destroy': {
    methods: ["DELETE"],
    pattern: '/app/tools/contacts/groups/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['contacts.groups.destroy']['types'],
  },
  'contacts.update': {
    methods: ["PATCH"],
    pattern: '/app/tools/contacts/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[1,"id"]],
    types: placeholder as Registry['contacts.update']['types'],
  },
  'contacts.destroy': {
    methods: ["DELETE"],
    pattern: '/app/tools/contacts/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"contacts"],[1,"id"]],
    types: placeholder as Registry['contacts.destroy']['types'],
  },
  'validator.index': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/validator',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"]],
    types: placeholder as Registry['validator.index']['types'],
  },
  'validator.estimate': {
    methods: ["POST"],
    pattern: '/app/tools/validator/estimate',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"estimate"]],
    types: placeholder as Registry['validator.estimate']['types'],
  },
  'validator.store': {
    methods: ["POST"],
    pattern: '/app/tools/validator/runs',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"]],
    types: placeholder as Registry['validator.store']['types'],
  },
  'validator.results': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/validator/runs/:id/results',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"],[0,"results"]],
    types: placeholder as Registry['validator.results']['types'],
  },
  'validator.export': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/validator/runs/:id/export',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"],[0,"export"]],
    types: placeholder as Registry['validator.export']['types'],
  },
  'validator.cancel': {
    methods: ["POST"],
    pattern: '/app/tools/validator/runs/:id/cancel',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"],[0,"cancel"]],
    types: placeholder as Registry['validator.cancel']['types'],
  },
  'validator.resume': {
    methods: ["POST"],
    pattern: '/app/tools/validator/runs/:id/resume',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"],[0,"resume"]],
    types: placeholder as Registry['validator.resume']['types'],
  },
  'validator.saveActive': {
    methods: ["POST"],
    pattern: '/app/tools/validator/runs/:id/save-active',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"],[0,"save-active"]],
    types: placeholder as Registry['validator.saveActive']['types'],
  },
  'validator.destroy': {
    methods: ["DELETE"],
    pattern: '/app/tools/validator/runs/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"validator"],[0,"runs"],[1,"id"]],
    types: placeholder as Registry['validator.destroy']['types'],
  },
  'templates.index': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/templates',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"]],
    types: placeholder as Registry['templates.index']['types'],
  },
  'templates.store': {
    methods: ["POST"],
    pattern: '/app/tools/templates',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"]],
    types: placeholder as Registry['templates.store']['types'],
  },
  'templates.uploads.create': {
    methods: ["POST"],
    pattern: '/app/tools/templates/uploads',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"uploads"]],
    types: placeholder as Registry['templates.uploads.create']['types'],
  },
  'templates.uploads.complete': {
    methods: ["POST"],
    pattern: '/app/tools/templates/uploads/:id/complete',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"uploads"],[1,"id"],[0,"complete"]],
    types: placeholder as Registry['templates.uploads.complete']['types'],
  },
  'templates.waba.sync': {
    methods: ["POST"],
    pattern: '/app/tools/templates/waba/sync',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"waba"],[0,"sync"]],
    types: placeholder as Registry['templates.waba.sync']['types'],
  },
  'templates.groups.store': {
    methods: ["POST"],
    pattern: '/app/tools/templates/groups',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"groups"]],
    types: placeholder as Registry['templates.groups.store']['types'],
  },
  'templates.groups.update': {
    methods: ["PATCH"],
    pattern: '/app/tools/templates/groups/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['templates.groups.update']['types'],
  },
  'templates.groups.destroy': {
    methods: ["DELETE"],
    pattern: '/app/tools/templates/groups/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[0,"groups"],[1,"id"]],
    types: placeholder as Registry['templates.groups.destroy']['types'],
  },
  'templates.duplicate': {
    methods: ["POST"],
    pattern: '/app/tools/templates/:id/duplicate',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[1,"id"],[0,"duplicate"]],
    types: placeholder as Registry['templates.duplicate']['types'],
  },
  'templates.update': {
    methods: ["PATCH"],
    pattern: '/app/tools/templates/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[1,"id"]],
    types: placeholder as Registry['templates.update']['types'],
  },
  'templates.destroy': {
    methods: ["DELETE"],
    pattern: '/app/tools/templates/:id',
    tokens: [[0,"app"],[0,"tools"],[0,"templates"],[1,"id"]],
    types: placeholder as Registry['templates.destroy']['types'],
  },
  'number-generator.index': {
    methods: ["GET","HEAD"],
    pattern: '/app/tools/number-generator',
    tokens: [[0,"app"],[0,"tools"],[0,"number-generator"]],
    types: placeholder as Registry['number-generator.index']['types'],
  },
  'number-generator.generate': {
    methods: ["POST"],
    pattern: '/app/tools/number-generator',
    tokens: [[0,"app"],[0,"tools"],[0,"number-generator"]],
    types: placeholder as Registry['number-generator.generate']['types'],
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
  'admin.users': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/users',
    tokens: [[0,"app"],[0,"admin"],[0,"users"]],
    types: placeholder as Registry['admin.users']['types'],
  },
  'admin.users.list': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/users/list',
    tokens: [[0,"app"],[0,"admin"],[0,"users"],[0,"list"]],
    types: placeholder as Registry['admin.users.list']['types'],
  },
  'admin.users.update': {
    methods: ["PATCH"],
    pattern: '/app/admin/users/:id',
    tokens: [[0,"app"],[0,"admin"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['admin.users.update']['types'],
  },
  'admin.users.impersonate': {
    methods: ["POST"],
    pattern: '/app/admin/users/:id/impersonate',
    tokens: [[0,"app"],[0,"admin"],[0,"users"],[1,"id"],[0,"impersonate"]],
    types: placeholder as Registry['admin.users.impersonate']['types'],
  },
  'admin.audit': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/audit-logs',
    tokens: [[0,"app"],[0,"admin"],[0,"audit-logs"]],
    types: placeholder as Registry['admin.audit']['types'],
  },
  'admin.audit.list': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/audit-logs/list',
    tokens: [[0,"app"],[0,"admin"],[0,"audit-logs"],[0,"list"]],
    types: placeholder as Registry['admin.audit.list']['types'],
  },
  'admin.settings': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/settings',
    tokens: [[0,"app"],[0,"admin"],[0,"settings"]],
    types: placeholder as Registry['admin.settings']['types'],
  },
  'admin.settings.update': {
    methods: ["PUT"],
    pattern: '/app/admin/settings',
    tokens: [[0,"app"],[0,"admin"],[0,"settings"]],
    types: placeholder as Registry['admin.settings.update']['types'],
  },
  'admin.system': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/system',
    tokens: [[0,"app"],[0,"admin"],[0,"system"]],
    types: placeholder as Registry['admin.system']['types'],
  },
  'admin.system.status': {
    methods: ["GET","HEAD"],
    pattern: '/app/admin/system/status',
    tokens: [[0,"app"],[0,"admin"],[0,"system"],[0,"status"]],
    types: placeholder as Registry['admin.system.status']['types'],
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
