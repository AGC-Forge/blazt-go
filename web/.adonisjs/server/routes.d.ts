import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.email': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'password.update': { paramsTuple?: []; params?: {} }
    'oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'impersonate.stop': { paramsTuple?: []; params?: {} }
    'email.notice': { paramsTuple?: []; params?: {} }
    'email.resend': { paramsTuple?: []; params?: {} }
    'webhooks.waha': { paramsTuple: [ParamValue]; params: {'channelId': ParamValue} }
    'webhooks.meta.verify': { paramsTuple?: []; params?: {} }
    'webhooks.meta': { paramsTuple?: []; params?: {} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'app.index': { paramsTuple?: []; params?: {} }
    'app.devices': { paramsTuple?: []; params?: {} }
    'devices.store': { paramsTuple?: []; params?: {} }
    'devices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.qr': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.pairingCode': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.sync': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.reconnect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.restart': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.logout': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.history': { paramsTuple?: []; params?: {} }
    'history.search': { paramsTuple?: []; params?: {} }
    'history.export': { paramsTuple?: []; params?: {} }
    'app.settings': { paramsTuple?: []; params?: {} }
    'settings.sender': { paramsTuple?: []; params?: {} }
    'app.profile': { paramsTuple?: []; params?: {} }
    'profile.update': { paramsTuple?: []; params?: {} }
    'profile.password': { paramsTuple?: []; params?: {} }
    'app.sender': { paramsTuple?: []; params?: {} }
    'sender.audience': { paramsTuple?: []; params?: {} }
    'sender.store': { paramsTuple?: []; params?: {} }
    'sender.recipients': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.pause': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.resume': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.stop': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.tools': { paramsTuple?: []; params?: {} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'contacts.store': { paramsTuple?: []; params?: {} }
    'contacts.bulk': { paramsTuple?: []; params?: {} }
    'contacts.imports.store': { paramsTuple?: []; params?: {} }
    'contacts.imports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.groups.store': { paramsTuple?: []; params?: {} }
    'contacts.groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.index': { paramsTuple?: []; params?: {} }
    'validator.estimate': { paramsTuple?: []; params?: {} }
    'validator.store': { paramsTuple?: []; params?: {} }
    'validator.results': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.resume': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.saveActive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.index': { paramsTuple?: []; params?: {} }
    'templates.store': { paramsTuple?: []; params?: {} }
    'templates.uploads.create': { paramsTuple?: []; params?: {} }
    'templates.uploads.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.waba.sync': { paramsTuple?: []; params?: {} }
    'templates.groups.store': { paramsTuple?: []; params?: {} }
    'templates.groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.duplicate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'number-generator.index': { paramsTuple?: []; params?: {} }
    'number-generator.generate': { paramsTuple?: []; params?: {} }
    'realtime.token': { paramsTuple?: []; params?: {} }
    'realtime.subscribe': { paramsTuple?: []; params?: {} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.list': { paramsTuple?: []; params?: {} }
    'admin.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.impersonate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.audit': { paramsTuple?: []; params?: {} }
    'admin.audit.list': { paramsTuple?: []; params?: {} }
    'admin.settings': { paramsTuple?: []; params?: {} }
    'admin.settings.update': { paramsTuple?: []; params?: {} }
    'admin.system': { paramsTuple?: []; params?: {} }
    'admin.system.status': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'email.notice': { paramsTuple?: []; params?: {} }
    'webhooks.meta.verify': { paramsTuple?: []; params?: {} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'app.index': { paramsTuple?: []; params?: {} }
    'app.devices': { paramsTuple?: []; params?: {} }
    'devices.qr': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.history': { paramsTuple?: []; params?: {} }
    'history.search': { paramsTuple?: []; params?: {} }
    'history.export': { paramsTuple?: []; params?: {} }
    'app.settings': { paramsTuple?: []; params?: {} }
    'app.profile': { paramsTuple?: []; params?: {} }
    'app.sender': { paramsTuple?: []; params?: {} }
    'sender.recipients': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.tools': { paramsTuple?: []; params?: {} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'contacts.imports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.index': { paramsTuple?: []; params?: {} }
    'validator.results': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.index': { paramsTuple?: []; params?: {} }
    'number-generator.index': { paramsTuple?: []; params?: {} }
    'realtime.token': { paramsTuple?: []; params?: {} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.list': { paramsTuple?: []; params?: {} }
    'admin.audit': { paramsTuple?: []; params?: {} }
    'admin.audit.list': { paramsTuple?: []; params?: {} }
    'admin.settings': { paramsTuple?: []; params?: {} }
    'admin.system': { paramsTuple?: []; params?: {} }
    'admin.system.status': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'health': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'email.notice': { paramsTuple?: []; params?: {} }
    'webhooks.meta.verify': { paramsTuple?: []; params?: {} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'app.index': { paramsTuple?: []; params?: {} }
    'app.devices': { paramsTuple?: []; params?: {} }
    'devices.qr': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.history': { paramsTuple?: []; params?: {} }
    'history.search': { paramsTuple?: []; params?: {} }
    'history.export': { paramsTuple?: []; params?: {} }
    'app.settings': { paramsTuple?: []; params?: {} }
    'app.profile': { paramsTuple?: []; params?: {} }
    'app.sender': { paramsTuple?: []; params?: {} }
    'sender.recipients': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'app.tools': { paramsTuple?: []; params?: {} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'contacts.imports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.index': { paramsTuple?: []; params?: {} }
    'validator.results': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.index': { paramsTuple?: []; params?: {} }
    'number-generator.index': { paramsTuple?: []; params?: {} }
    'realtime.token': { paramsTuple?: []; params?: {} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.list': { paramsTuple?: []; params?: {} }
    'admin.audit': { paramsTuple?: []; params?: {} }
    'admin.audit.list': { paramsTuple?: []; params?: {} }
    'admin.settings': { paramsTuple?: []; params?: {} }
    'admin.system': { paramsTuple?: []; params?: {} }
    'admin.system.status': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'password.email': { paramsTuple?: []; params?: {} }
    'password.update': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'impersonate.stop': { paramsTuple?: []; params?: {} }
    'email.resend': { paramsTuple?: []; params?: {} }
    'webhooks.waha': { paramsTuple: [ParamValue]; params: {'channelId': ParamValue} }
    'webhooks.meta': { paramsTuple?: []; params?: {} }
    'devices.store': { paramsTuple?: []; params?: {} }
    'devices.pairingCode': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.sync': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.reconnect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.restart': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.logout': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.audience': { paramsTuple?: []; params?: {} }
    'sender.store': { paramsTuple?: []; params?: {} }
    'sender.pause': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.resume': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.stop': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.store': { paramsTuple?: []; params?: {} }
    'contacts.bulk': { paramsTuple?: []; params?: {} }
    'contacts.imports.store': { paramsTuple?: []; params?: {} }
    'contacts.groups.store': { paramsTuple?: []; params?: {} }
    'validator.estimate': { paramsTuple?: []; params?: {} }
    'validator.store': { paramsTuple?: []; params?: {} }
    'validator.cancel': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.resume': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.saveActive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.store': { paramsTuple?: []; params?: {} }
    'templates.uploads.create': { paramsTuple?: []; params?: {} }
    'templates.uploads.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.waba.sync': { paramsTuple?: []; params?: {} }
    'templates.groups.store': { paramsTuple?: []; params?: {} }
    'templates.duplicate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'number-generator.generate': { paramsTuple?: []; params?: {} }
    'realtime.subscribe': { paramsTuple?: []; params?: {} }
    'admin.users.impersonate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
    'devices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.groups.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'devices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sender.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'validator.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.groups.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'templates.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'settings.sender': { paramsTuple?: []; params?: {} }
    'profile.update': { paramsTuple?: []; params?: {} }
    'profile.password': { paramsTuple?: []; params?: {} }
    'admin.settings.update': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}