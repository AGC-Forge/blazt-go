/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  health: typeof routes['health']
  newAccount: {
    create: typeof routes['new_account.create']
    store: typeof routes['new_account.store']
  }
  session: {
    create: typeof routes['session.create']
    store: typeof routes['session.store']
    destroy: typeof routes['session.destroy']
  }
  password: {
    forgot: typeof routes['password.forgot']
    email: typeof routes['password.email']
    reset: typeof routes['password.reset']
    update: typeof routes['password.update']
  }
  oauth: {
    redirect: typeof routes['oauth.redirect']
    callback: typeof routes['oauth.callback']
  }
  impersonate: {
    stop: typeof routes['impersonate.stop']
  }
  email: {
    notice: typeof routes['email.notice']
    resend: typeof routes['email.resend']
    verify: typeof routes['email.verify']
  }
  webhooks: {
    waha: typeof routes['webhooks.waha']
    meta: typeof routes['webhooks.meta'] & {
      verify: typeof routes['webhooks.meta.verify']
    }
  }
  app: {
    index: typeof routes['app.index']
    devices: typeof routes['app.devices']
    history: typeof routes['app.history']
    settings: typeof routes['app.settings']
    profile: typeof routes['app.profile']
    sender: typeof routes['app.sender']
    tools: typeof routes['app.tools']
  }
  devices: {
    store: typeof routes['devices.store']
    update: typeof routes['devices.update']
    destroy: typeof routes['devices.destroy']
    qr: typeof routes['devices.qr']
    pairingCode: typeof routes['devices.pairingCode']
    sync: typeof routes['devices.sync']
    reconnect: typeof routes['devices.reconnect']
    restart: typeof routes['devices.restart']
    logout: typeof routes['devices.logout']
  }
  history: {
    search: typeof routes['history.search']
    export: typeof routes['history.export']
  }
  settings: {
    sender: typeof routes['settings.sender']
  }
  profile: {
    update: typeof routes['profile.update']
    password: typeof routes['profile.password']
  }
  sender: {
    audience: typeof routes['sender.audience']
    store: typeof routes['sender.store']
    recipients: typeof routes['sender.recipients']
    pause: typeof routes['sender.pause']
    resume: typeof routes['sender.resume']
    stop: typeof routes['sender.stop']
    destroy: typeof routes['sender.destroy']
  }
  contacts: {
    index: typeof routes['contacts.index']
    store: typeof routes['contacts.store']
    bulk: typeof routes['contacts.bulk']
    imports: {
      store: typeof routes['contacts.imports.store']
      show: typeof routes['contacts.imports.show']
    }
    groups: {
      store: typeof routes['contacts.groups.store']
      update: typeof routes['contacts.groups.update']
      destroy: typeof routes['contacts.groups.destroy']
    }
    update: typeof routes['contacts.update']
    destroy: typeof routes['contacts.destroy']
  }
  validator: {
    index: typeof routes['validator.index']
    estimate: typeof routes['validator.estimate']
    store: typeof routes['validator.store']
    results: typeof routes['validator.results']
    export: typeof routes['validator.export']
    cancel: typeof routes['validator.cancel']
    resume: typeof routes['validator.resume']
    saveActive: typeof routes['validator.saveActive']
    destroy: typeof routes['validator.destroy']
  }
  templates: {
    index: typeof routes['templates.index']
    store: typeof routes['templates.store']
    uploads: {
      create: typeof routes['templates.uploads.create']
      complete: typeof routes['templates.uploads.complete']
    }
    waba: {
      sync: typeof routes['templates.waba.sync']
    }
    groups: {
      store: typeof routes['templates.groups.store']
      update: typeof routes['templates.groups.update']
      destroy: typeof routes['templates.groups.destroy']
    }
    duplicate: typeof routes['templates.duplicate']
    update: typeof routes['templates.update']
    destroy: typeof routes['templates.destroy']
  }
  numberGenerator: {
    index: typeof routes['number-generator.index']
    generate: typeof routes['number-generator.generate']
  }
  realtime: {
    token: typeof routes['realtime.token']
    subscribe: typeof routes['realtime.subscribe']
  }
  admin: {
    index: typeof routes['admin.index']
    users: typeof routes['admin.users'] & {
      list: typeof routes['admin.users.list']
      update: typeof routes['admin.users.update']
      impersonate: typeof routes['admin.users.impersonate']
    }
    audit: typeof routes['admin.audit'] & {
      list: typeof routes['admin.audit.list']
    }
    settings: typeof routes['admin.settings'] & {
      update: typeof routes['admin.settings.update']
    }
    system: typeof routes['admin.system'] & {
      status: typeof routes['admin.system.status']
    }
  }
}
