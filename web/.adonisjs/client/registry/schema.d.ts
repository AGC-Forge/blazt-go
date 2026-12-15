/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'home': {
    methods: ["GET","HEAD"]
    pattern: '/'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'health': {
    methods: ["GET","HEAD"]
    pattern: '/health'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'new_account.create': {
    methods: ["GET","HEAD"]
    pattern: '/signup'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['create']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['create']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['create']>>>
    }
  }
  'new_account.store': {
    methods: ["POST"]
    pattern: '/signup'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').signupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').signupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/new_account_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'session.create': {
    methods: ["GET","HEAD"]
    pattern: '/login'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['create']>>>
    }
  }
  'session.store': {
    methods: ["POST"]
    pattern: '/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').loginValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').loginValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'password.forgot': {
    methods: ["GET","HEAD"]
    pattern: '/forgot-password'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>>
    }
  }
  'password.email': {
    methods: ["POST"]
    pattern: '/forgot-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').emailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').emailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['sendResetLink']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['sendResetLink']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['sendResetLink']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'password.reset': {
    methods: ["GET","HEAD"]
    pattern: '/reset-password/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>>
    }
  }
  'password.update': {
    methods: ["POST"]
    pattern: '/reset-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').resetPasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').resetPasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['updatePassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['updatePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['updatePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'oauth.redirect': {
    methods: ["GET","HEAD"]
    pattern: '/oauth/:provider/redirect'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { provider: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['redirect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['redirect']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['redirect']>>>
    }
  }
  'oauth.callback': {
    methods: ["GET","HEAD"]
    pattern: '/oauth/:provider/callback'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { provider: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['callback']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['callback']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/o_auths_controller').default['callback']>>>
    }
  }
  'session.destroy': {
    methods: ["POST"]
    pattern: '/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/session_controller').default['destroy']>>>
    }
  }
  'impersonate.stop': {
    methods: ["POST"]
    pattern: '/impersonate/stop'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['stopImpersonating']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['stopImpersonating']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['stopImpersonating']>>>
    }
  }
  'email.notice': {
    methods: ["GET","HEAD"]
    pattern: '/verify-email'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verificationNotice']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verificationNotice']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verificationNotice']>>>
    }
  }
  'email.resend': {
    methods: ["POST"]
    pattern: '/verify-email/resend'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resendVerification']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resendVerification']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resendVerification']>>>
    }
  }
  'webhooks.waha': {
    methods: ["POST"]
    pattern: '/webhooks/waha/:channelId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { channelId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/webhooks/waha_webhooks_controller').default['handle']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/webhooks/waha_webhooks_controller').default['handle']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/webhooks/waha_webhooks_controller').default['handle']>>>
    }
  }
  'webhooks.meta.verify': {
    methods: ["GET","HEAD"]
    pattern: '/webhooks/meta'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['verify']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['verify']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['verify']>>>
    }
  }
  'webhooks.meta': {
    methods: ["POST"]
    pattern: '/webhooks/meta'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['handle']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['handle']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/webhooks/meta_webhooks_controller').default['handle']>>>
    }
  }
  'email.verify': {
    methods: ["GET","HEAD"]
    pattern: '/verify-email/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verifyEmail']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verifyEmail']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verifyEmail']>>>
    }
  }
  'app.index': {
    methods: ["GET","HEAD"]
    pattern: '/app'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/dashboard_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/dashboard_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/dashboard_controller').default['index']>>>
    }
  }
  'app.devices': {
    methods: ["GET","HEAD"]
    pattern: '/app/devices'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['index']>>>
    }
  }
  'devices.store': {
    methods: ["POST"]
    pattern: '/app/devices'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/device').createMetaDeviceValidator)>|InferInput<(typeof import('#validators/device').createWahaDeviceValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/device').createMetaDeviceValidator)>|InferInput<(typeof import('#validators/device').createWahaDeviceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'devices.update': {
    methods: ["PATCH"]
    pattern: '/app/devices/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/device').renameDeviceValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/device').renameDeviceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'devices.destroy': {
    methods: ["DELETE"]
    pattern: '/app/devices/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['destroy']>>>
    }
  }
  'devices.qr': {
    methods: ["GET","HEAD"]
    pattern: '/app/devices/:id/qr'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['qr']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['qr']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['qr']>>>
    }
  }
  'devices.pairingCode': {
    methods: ["POST"]
    pattern: '/app/devices/:id/pairing-code'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/device').pairingCodeValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/device').pairingCodeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['pairingCode']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['pairingCode']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['pairingCode']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'devices.sync': {
    methods: ["POST"]
    pattern: '/app/devices/:id/sync'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['sync']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['sync']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['sync']>>>
    }
  }
  'devices.reconnect': {
    methods: ["POST"]
    pattern: '/app/devices/:id/reconnect'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['reconnect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['reconnect']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['reconnect']>>>
    }
  }
  'devices.restart': {
    methods: ["POST"]
    pattern: '/app/devices/:id/restart'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['restart']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['restart']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['restart']>>>
    }
  }
  'devices.logout': {
    methods: ["POST"]
    pattern: '/app/devices/:id/logout'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['logout']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['logout']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/devices_controller').default['logout']>>>
    }
  }
  'app.history': {
    methods: ["GET","HEAD"]
    pattern: '/app/history'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['index']>>>
    }
  }
  'history.search': {
    methods: ["GET","HEAD"]
    pattern: '/app/history/search'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/history').historyFiltersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['search']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'history.export': {
    methods: ["GET","HEAD"]
    pattern: '/app/history/export'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/history').historyFiltersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['export']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['export']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/history_controller').default['export']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'app.settings': {
    methods: ["GET","HEAD"]
    pattern: '/app/settings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['index']>>>
    }
  }
  'settings.sender': {
    methods: ["PUT"]
    pattern: '/app/settings/sender'
    types: {
      body: ExtractBody<InferInput<(typeof import('#services/sender/sender_settings').senderSettingsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#services/sender/sender_settings').senderSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['updateSender']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['updateSender']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/settings_controller').default['updateSender']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'app.profile': {
    methods: ["GET","HEAD"]
    pattern: '/app/profile'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['index']>>>
    }
  }
  'profile.update': {
    methods: ["PUT"]
    pattern: '/profile'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').updateOwnProfiileValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').updateOwnProfiileValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updateProfile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updateProfile']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updateProfile']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'profile.password': {
    methods: ["PUT"]
    pattern: '/profile/password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').updatePasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').updatePasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updatePassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updatePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/profile_controller').default['updatePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'app.sender': {
    methods: ["GET","HEAD"]
    pattern: '/app/sender'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['index']>>>
    }
  }
  'sender.audience': {
    methods: ["POST"]
    pattern: '/app/sender/audience'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/campaign').audienceValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/campaign').audienceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['audience']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['audience']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['audience']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'sender.store': {
    methods: ["POST"]
    pattern: '/app/sender/campaigns'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/campaign').runCampaignValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/campaign').runCampaignValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'sender.recipients': {
    methods: ["GET","HEAD"]
    pattern: '/app/sender/campaigns/:id/recipients'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/campaign').recipientsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['recipients']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['recipients']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['recipients']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'sender.pause': {
    methods: ["POST"]
    pattern: '/app/sender/campaigns/:id/pause'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['pause']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['pause']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['pause']>>>
    }
  }
  'sender.resume': {
    methods: ["POST"]
    pattern: '/app/sender/campaigns/:id/resume'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['resume']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['resume']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['resume']>>>
    }
  }
  'sender.stop': {
    methods: ["POST"]
    pattern: '/app/sender/campaigns/:id/stop'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['stop']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['stop']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['stop']>>>
    }
  }
  'sender.destroy': {
    methods: ["DELETE"]
    pattern: '/app/sender/campaigns/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/senders_controller').default['destroy']>>>
    }
  }
  'app.tools': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/tools_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/tools_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/tools_controller').default['index']>>>
    }
  }
  'contacts.index': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/contacts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['index']>>>
    }
  }
  'contacts.store': {
    methods: ["POST"]
    pattern: '/app/tools/contacts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').contactValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').contactValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.bulk': {
    methods: ["POST"]
    pattern: '/app/tools/contacts/bulk'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').bulkContactValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').bulkContactValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['bulk']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.imports.store': {
    methods: ["POST"]
    pattern: '/app/tools/contacts/imports'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').importValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').importValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeImport']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeImport']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeImport']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.imports.show': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/contacts/imports/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['showImport']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['showImport']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['showImport']>>>
    }
  }
  'contacts.groups.store': {
    methods: ["POST"]
    pattern: '/app/tools/contacts/groups'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').groupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').groupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['storeGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.groups.update': {
    methods: ["PATCH"]
    pattern: '/app/tools/contacts/groups/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').groupValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').groupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['updateGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['updateGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['updateGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.groups.destroy': {
    methods: ["DELETE"]
    pattern: '/app/tools/contacts/groups/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroyGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroyGroup']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroyGroup']>>>
    }
  }
  'contacts.update': {
    methods: ["PATCH"]
    pattern: '/app/tools/contacts/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contact').contactValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contact').contactValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contacts.destroy': {
    methods: ["DELETE"]
    pattern: '/app/tools/contacts/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/contacts_controller').default['destroy']>>>
    }
  }
  'validator.index': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/validator'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['index']>>>
    }
  }
  'validator.estimate': {
    methods: ["POST"]
    pattern: '/app/tools/validator/estimate'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/validator').estimateValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/validator').estimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['estimate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['estimate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['estimate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.store': {
    methods: ["POST"]
    pattern: '/app/tools/validator/runs'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/validator').startValidationValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/validator').startValidationValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.results': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/validator/runs/:id/results'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/validator').resultsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['results']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['results']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['results']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.export': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/validator/runs/:id/export'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/validator').exportValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['export']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['export']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['export']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.cancel': {
    methods: ["POST"]
    pattern: '/app/tools/validator/runs/:id/cancel'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['cancel']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['cancel']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['cancel']>>>
    }
  }
  'validator.resume': {
    methods: ["POST"]
    pattern: '/app/tools/validator/runs/:id/resume'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/validator').resumeValidationValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/validator').resumeValidationValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['resume']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['resume']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['resume']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.saveActive': {
    methods: ["POST"]
    pattern: '/app/tools/validator/runs/:id/save-active'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/validator').saveActiveValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/validator').saveActiveValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['saveActive']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['saveActive']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['saveActive']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'validator.destroy': {
    methods: ["DELETE"]
    pattern: '/app/tools/validator/runs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/validator_controller').default['destroy']>>>
    }
  }
  'templates.index': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/templates'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['index']>>>
    }
  }
  'templates.store': {
    methods: ["POST"]
    pattern: '/app/tools/templates'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').templateValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/template').templateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.uploads.create': {
    methods: ["POST"]
    pattern: '/app/tools/templates/uploads'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').uploadValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/template').uploadValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['createUpload']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['createUpload']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['createUpload']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.uploads.complete': {
    methods: ["POST"]
    pattern: '/app/tools/templates/uploads/:id/complete'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['completeUpload']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['completeUpload']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['completeUpload']>>>
    }
  }
  'templates.waba.sync': {
    methods: ["POST"]
    pattern: '/app/tools/templates/waba/sync'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').syncWabaValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/template').syncWabaValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['syncWaba']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['syncWaba']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['syncWaba']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.groups.store': {
    methods: ["POST"]
    pattern: '/app/tools/templates/groups'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').templateGroupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/template').templateGroupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['storeGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['storeGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['storeGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.groups.update': {
    methods: ["PATCH"]
    pattern: '/app/tools/templates/groups/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').templateGroupValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/template').templateGroupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['updateGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['updateGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['updateGroup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.groups.destroy': {
    methods: ["DELETE"]
    pattern: '/app/tools/templates/groups/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroyGroup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroyGroup']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroyGroup']>>>
    }
  }
  'templates.duplicate': {
    methods: ["POST"]
    pattern: '/app/tools/templates/:id/duplicate'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['duplicate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['duplicate']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['duplicate']>>>
    }
  }
  'templates.update': {
    methods: ["PATCH"]
    pattern: '/app/tools/templates/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/template').templateValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/template').templateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'templates.destroy': {
    methods: ["DELETE"]
    pattern: '/app/tools/templates/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/templates_controller').default['destroy']>>>
    }
  }
  'number-generator.index': {
    methods: ["GET","HEAD"]
    pattern: '/app/tools/number-generator'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['index']>>>
    }
  }
  'number-generator.generate': {
    methods: ["POST"]
    pattern: '/app/tools/number-generator'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/number_generator').generateNumbersValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/number_generator').generateNumbersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['generate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['generate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/number_generators_controller').default['generate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'realtime.token': {
    methods: ["GET","HEAD"]
    pattern: '/app/realtime/token'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['token']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['token']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['token']>>>
    }
  }
  'realtime.subscribe': {
    methods: ["POST"]
    pattern: '/app/realtime/subscribe'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['subscribe']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['subscribe']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/app/realtime_controller').default['subscribe']>>>
    }
  }
  'admin.index': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/admin_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/admin_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/admin_controller').default['index']>>>
    }
  }
  'admin.users': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/users'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['index']>>>
    }
  }
  'admin.users.list': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/users/list'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['list']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['list']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['list']>>>
    }
  }
  'admin.users.update': {
    methods: ["PATCH"]
    pattern: '/app/admin/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['update']>>>
    }
  }
  'admin.users.impersonate': {
    methods: ["POST"]
    pattern: '/app/admin/users/:id/impersonate'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['impersonate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['impersonate']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/users_controller').default['impersonate']>>>
    }
  }
  'admin.audit': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/audit-logs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['index']>>>
    }
  }
  'admin.audit.list': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/audit-logs/list'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['list']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['list']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/audit_logs_controller').default['list']>>>
    }
  }
  'admin.settings': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/settings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['index']>>>
    }
  }
  'admin.settings.update': {
    methods: ["PUT"]
    pattern: '/app/admin/settings'
    types: {
      body: ExtractBody<InferInput<(typeof import('#services/admin/app_settings').appSettingsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#services/admin/app_settings').appSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/app_settings_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.system': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/system'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['index']>>>
    }
  }
  'admin.system.status': {
    methods: ["GET","HEAD"]
    pattern: '/app/admin/system/status'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['status']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['status']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/system_controller').default['status']>>>
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<typeof routes, Name>
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<typeof routes, Name>
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<typeof routes, Name>
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Request<typeof routes, M, P>
  export type Response<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Response<typeof routes, M, P>
  export type Params<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Params<typeof routes, M, P>
  export type Body<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Body<typeof routes, M, P>
  export type Query<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Query<typeof routes, M, P>
  export type Error<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Error<typeof routes, M, P>
}
