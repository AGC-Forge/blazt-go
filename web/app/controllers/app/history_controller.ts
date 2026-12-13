import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { Readable } from 'node:stream'
import { DateTime } from 'luxon'
import MessageSearch, { type HistoryFilters } from '#services/search/message_search'
import SenderSettingsService from '#services/sender/sender_settings'
import { historyFiltersValidator } from '#validators/history'

const PER_PAGE = 50

/** Quote a CSV cell; a leading = + - @ is prefixed so spreadsheets don't run it as a formula. */
function csvCell(value: unknown) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (/^[=+\-@\t\r]/.test(text) && !/^\+\d+$/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export default class HistoryController {
  async index({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const [campaigns, devices, settings] = await Promise.all([
      db
        .from('campaigns')
        .where('user_id', user.id)
        .orderBy('created_at', 'desc')
        .limit(200)
        .select('id', 'name'),
      db
        .from('channels')
        .where('user_id', user.id)
        .whereNull('deleted_at')
        .orderBy('name')
        .select('id', 'name'),
      SenderSettingsService.get(user.id),
    ])
    return inertia.render('app/history/index', {
      campaigns: campaigns.map((c) => ({ id: c.id as string, name: c.name as string })),
      devices: devices.map((d) => ({ id: d.id as string, name: d.name as string })),
      timezone: settings.timezone,
    })
  }

  async search({ request, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const { page = 1, ...filters } = await historyFiltersValidator.validate(request.qs())
    const settings = await SenderSettingsService.get(user.id)
    return MessageSearch.search(
      user.id,
      { ...filters, timezone: settings.timezone },
      page,
      PER_PAGE
    )
  }

  async export({ request, auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const input = await historyFiltersValidator.validate(request.qs())
    delete input.page
    const settings = await SenderSettingsService.get(user.id)
    const filters: HistoryFilters = { ...input, timezone: settings.timezone }
    const local = (v: string | null) =>
      v ? DateTime.fromISO(v).setZone(settings.timezone).toFormat('yyyy-MM-dd HH:mm:ss') : ''

    async function* lines() {
      // BOM so Excel opens UTF-8 (names, emoji) correctly.
      yield (
        '﻿' +
        [
          'phone',
          'name',
          'status',
          'error',
          'campaign',
          'device',
          'template',
          'message',
          'sent_at',
          'delivered_at',
          'read_at',
          'updated_at',
        ].join(',') +
        '\n'
      )
      for await (const r of MessageSearch.exportRows(user.id, filters)) {
        yield (
          [
            r.phone,
            r.name,
            r.status,
            r.error,
            r.campaign,
            r.device,
            r.template,
            r.message,
            local(r.sentAt),
            local(r.deliveredAt),
            local(r.readAt),
            local(r.updatedAt),
          ]
            .map(csvCell)
            .join(',') + '\n'
        )
      }
    }

    const stamp = DateTime.now().setZone(settings.timezone).toFormat('yyyyMMdd-HHmm')
    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', `attachment; filename="history-${stamp}.csv"`)
    response.stream(Readable.from(lines()))
  }
}
