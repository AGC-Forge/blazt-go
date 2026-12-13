import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import redis from '@adonisjs/redis/services/main'
import { DateTime } from 'luxon'
import Channel from '#models/channel'
import { dailyLimitFor, dayKey } from '#services/sender/campaign_service'
import SenderSettingsService from '#services/sender/sender_settings'
import { dashboardValidator } from '#validators/history'

export default class DashboardController {
  async index({ inertia, auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    // An unknown range falls back to 7 days instead of bouncing the page.
    const [, parsed] = await dashboardValidator.tryValidate(request.qs())
    const days = parsed?.days ?? 7
    const settings = await SenderSettingsService.get(user.id)
    const tz = settings.timezone
    const start = DateTime.now()
      .setZone(tz)
      .startOf('day')
      .minus({ days: days - 1 })
    const since = start.toJSDate()

    // One row per day in the user's time zone, each event counted on the day it happened.
    const dailyRows = await db.rawQuery(
      `
      with d as (
        select generate_series(?::date, (now() at time zone ?)::date, interval '1 day')::date as day
      ),
      ev as (
        select (sent_at at time zone ?)::date as day, 'sent' as kind from campaign_recipients
          where user_id = ? and sent_at >= ?
        union all
        select (delivered_at at time zone ?)::date, 'delivered' from campaign_recipients
          where user_id = ? and delivered_at >= ?
        union all
        select (read_at at time zone ?)::date, 'read' from campaign_recipients
          where user_id = ? and read_at >= ?
        union all
        select (updated_at at time zone ?)::date, 'failed' from campaign_recipients
          where user_id = ? and status = 'failed' and updated_at >= ?
      )
      select to_char(d.day, 'YYYY-MM-DD') as day,
        count(ev.kind) filter (where ev.kind = 'sent')::int as sent,
        count(ev.kind) filter (where ev.kind = 'delivered')::int as delivered,
        count(ev.kind) filter (where ev.kind = 'read')::int as read,
        count(ev.kind) filter (where ev.kind = 'failed')::int as failed
      from d left join ev on ev.day = d.day
      group by d.day order by d.day
      `,
      [
        start.toISODate(),
        tz,
        tz,
        user.id,
        since,
        tz,
        user.id,
        since,
        tz,
        user.id,
        since,
        tz,
        user.id,
        since,
      ]
    )
    const daily = dailyRows.rows as {
      day: string
      sent: number
      delivered: number
      read: number
      failed: number
    }[]
    const totals = daily.reduce(
      (acc, d) => ({
        sent: acc.sent + d.sent,
        delivered: acc.delivered + d.delivered,
        read: acc.read + d.read,
        failed: acc.failed + d.failed,
      }),
      { sent: 0, delivered: 0, read: 0, failed: 0 }
    )

    const [campaignRows, contactRow, channels, recent] = await Promise.all([
      db
        .from('campaigns')
        .where('user_id', user.id)
        .whereIn('status', ['running', 'paused'])
        .orderBy('created_at', 'desc')
        .select(
          'id',
          'name',
          'status',
          'total',
          'sent_count',
          'failed_count',
          'skipped_count',
          'pause_reason'
        ),
      db
        .from('contacts')
        .where('user_id', user.id)
        .select(
          db.raw('count(*)::int as total'),
          db.raw(`count(*) filter (where wa_status = 'active')::int as active`),
          db.raw('count(*) filter (where opted_out)::int as opted_out')
        )
        .first(),
      Channel.query().where('user_id', user.id).whereNull('deleted_at').orderBy('name'),
      db
        .from('campaign_recipients as r')
        .join('campaigns as c', 'c.id', 'r.campaign_id')
        .leftJoin('channels as ch', 'ch.id', 'r.channel_id')
        .where('r.user_id', user.id)
        .whereNotIn('r.status', ['pending', 'sending'])
        .orderBy('r.updated_at', 'desc')
        .limit(8)
        .select(
          'r.id',
          'r.phone_e164 as phone',
          'r.name',
          'r.status',
          'r.error',
          'r.message',
          'r.updated_at as updatedAt',
          'c.name as campaign',
          'ch.name as device'
        ),
    ])

    const devices = await Promise.all(
      channels.map(async (ch) => ({
        id: ch.id,
        name: ch.name,
        type: ch.type,
        status: ch.status,
        phoneNumber: ch.phoneNumber,
        sentToday: Number((await redis.get(dayKey(ch.id, settings))) ?? 0),
        dailyLimit: dailyLimitFor(ch, settings),
      }))
    )

    return inertia.render('app/index', {
      days,
      timezone: tz,
      daily,
      totals,
      campaigns: campaignRows.map((c) => ({
        id: c.id as string,
        name: c.name as string,
        status: c.status as string,
        total: Number(c.total),
        done: Number(c.sent_count) + Number(c.failed_count) + Number(c.skipped_count),
        pauseReason: (c.pause_reason as string | null) ?? null,
      })),
      contacts: {
        total: Number(contactRow?.total ?? 0),
        active: Number(contactRow?.active ?? 0),
        optedOut: Number(contactRow?.opted_out ?? 0),
      },
      devices,
      recent: recent.map((r) => ({
        id: String(r.id),
        phone: r.phone as string,
        name: (r.name as string | null) ?? null,
        status: r.status as string,
        error: (r.error as string | null) ?? null,
        message: (r.message as string | null) ?? null,
        updatedAt: new Date(r.updatedAt).toISOString(),
        campaign: (r.campaign as string | null) ?? null,
        device: (r.device as string | null) ?? null,
      })),
    })
  }
}
