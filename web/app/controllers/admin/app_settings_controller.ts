import type { HttpContext } from '@adonisjs/core/http'
import AppSettingsService, {
  DEFAULT_APP_SETTINGS,
  appSettingsValidator,
} from '#services/admin/app_settings'
import AuditService from '#services/admin/audit_service'

export default class AppSettingsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('app/admin/settings/index', {
      settings: await AppSettingsService.get(),
      defaults: DEFAULT_APP_SETTINGS,
    })
  }

  async update(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(appSettingsValidator)
    const before = await AppSettingsService.get()
    const settings = await AppSettingsService.save(
      { ...input, maintenanceMessage: input.maintenanceMessage ?? '' },
      ctx.auth.getUserOrFail().id
    )
    // Only what changed goes in the log.
    const changes: Record<string, { from: unknown; to: unknown }> = {}
    for (const key of Object.keys(settings) as (keyof typeof settings)[]) {
      if (JSON.stringify(before[key]) !== JSON.stringify(settings[key])) {
        changes[key] = { from: before[key], to: settings[key] }
      }
    }
    if (Object.keys(changes).length) {
      await AuditService.log(ctx, 'admin.settings_updated', { meta: changes })
    }
    return { settings }
  }
}
