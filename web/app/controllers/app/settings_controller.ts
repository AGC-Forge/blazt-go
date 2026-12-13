import type { HttpContext } from '@adonisjs/core/http'
import SenderSettingsService, {
  DEFAULT_SENDER_SETTINGS,
  senderSettingsValidator,
} from '#services/sender/sender_settings'

import AppSettingsService from '#services/admin/app_settings'
import AuditService from '#services/admin/audit_service'

export default class SettingsController {
  async index({ inertia, auth }: HttpContext) {
    const app = await AppSettingsService.get()
    return inertia.render('app/settings/index', {
      sender: await SenderSettingsService.get(auth.getUserOrFail().id),
      defaults: DEFAULT_SENDER_SETTINGS,
      timezones: Intl.supportedValuesOf('timeZone'),
      minIntervalSeconds: app.minIntervalSeconds,
    })
  }

  async updateSender(ctx: HttpContext) {
    const { request, auth, response, i18n } = ctx
    const input = await request.validateUsing(senderSettingsValidator)
    const { minIntervalSeconds } = await AppSettingsService.get()
    if (input.intervalMin < minIntervalSeconds) {
      const message = i18n.t(
        'messages.sender.errors.interval_too_low',
        { min: minIntervalSeconds },
        'Interval too low'
      )
      return response.unprocessableEntity({
        message,
        errors: [{ field: 'intervalMin', rule: 'min', message }],
      })
    }
    const sender = await SenderSettingsService.save(auth.getUserOrFail().id, input)
    await AuditService.log(ctx, 'settings.sender_updated')
    return { sender }
  }
}
