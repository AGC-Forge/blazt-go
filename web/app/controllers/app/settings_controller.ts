import type { HttpContext } from '@adonisjs/core/http'
import SenderSettingsService, {
  DEFAULT_SENDER_SETTINGS,
  senderSettingsValidator,
} from '#services/sender/sender_settings'

export default class SettingsController {
  async index({ inertia, auth }: HttpContext) {
    return inertia.render('app/settings/index', {
      sender: await SenderSettingsService.get(auth.getUserOrFail().id),
      defaults: DEFAULT_SENDER_SETTINGS,
      timezones: Intl.supportedValuesOf('timeZone'),
    })
  }

  async updateSender({ request, auth }: HttpContext) {
    const input = await request.validateUsing(senderSettingsValidator)
    return { sender: await SenderSettingsService.save(auth.getUserOrFail().id, input) }
  }
}
