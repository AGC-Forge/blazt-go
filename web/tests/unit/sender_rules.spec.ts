import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { dailyLimitFor, dayKey, nextAllowedTime } from '#services/sender/campaign_service'
import { wahaMessageKey } from '#services/sender/message_sender'
import { DEFAULT_SENDER_SETTINGS, type SenderSettings } from '#services/sender/sender_settings'
import { csvCell } from '#services/search/csv'
import type Channel from '#models/channel'

const settings = (over: Partial<SenderSettings> = {}): SenderSettings => ({
  ...DEFAULT_SENDER_SETTINGS,
  timezone: 'Asia/Jakarta',
  ...over,
})
const jakarta = (iso: string) => DateTime.fromISO(iso, { zone: 'Asia/Jakarta' }) as DateTime<true>

test.group('Sending hours', () => {
  test('inside the window sending is allowed', ({ assert }) => {
    const s = settings({ hoursEnabled: true, hoursStart: '08:00', hoursEnd: '20:00' })
    assert.isNull(nextAllowedTime(s, jakarta('2026-12-14T08:00')))
    assert.isNull(nextAllowedTime(s, jakarta('2026-12-14T19:59')))
  })

  test('before and after the window it waits for the next start', ({ assert }) => {
    const s = settings({ hoursEnabled: true, hoursStart: '08:00', hoursEnd: '20:00' })
    assert.equal(
      nextAllowedTime(s, jakarta('2026-12-14T06:30'))?.toISO(),
      jakarta('2026-12-14T08:00').toISO()
    )
    assert.equal(
      nextAllowedTime(s, jakarta('2026-12-14T20:00'))?.toISO(),
      jakarta('2026-12-15T08:00').toISO()
    )
  })

  test('an overnight window wraps past midnight', ({ assert }) => {
    const s = settings({ hoursEnabled: true, hoursStart: '22:00', hoursEnd: '02:00' })
    assert.isNull(nextAllowedTime(s, jakarta('2026-12-14T23:00')))
    assert.isNull(nextAllowedTime(s, jakarta('2026-12-15T01:59')))
    assert.equal(
      nextAllowedTime(s, jakarta('2026-12-15T12:00'))?.toISO(),
      jakarta('2026-12-15T22:00').toISO()
    )
  })

  test('hours switched off never wait', ({ assert }) => {
    assert.isNull(nextAllowedTime(settings({ hoursEnabled: false }), jakarta('2026-12-14T03:00')))
  })

  test('the daily counter key follows the sender time zone', ({ assert }) => {
    const utcLate = DateTime.fromISO('2026-12-14T20:00Z') as DateTime<true>
    assert.equal(dayKey('dev1', settings(), utcLate), 'sender:sent:dev1:2026-12-15')
  })
})

test.group('Device warm-up', () => {
  const channel = (daysOld: number) =>
    ({
      connectedAt: DateTime.now().minus({ days: daysOld }),
      createdAt: DateTime.now(),
    }) as unknown as Channel

  test('a new device starts low and ramps up to the daily limit', ({ assert }) => {
    const s = settings({ dailyLimit: 200, warmupDays: 10, warmupStart: 20 })
    assert.equal(dailyLimitFor(channel(0), s), 20)
    assert.equal(dailyLimitFor(channel(5), s), 110)
    assert.equal(dailyLimitFor(channel(10), s), 200)
    assert.equal(dailyLimitFor(channel(40), s), 200)
  })

  test('warm-up off means the full limit from day one', ({ assert }) => {
    assert.equal(dailyLimitFor(channel(0), settings({ dailyLimit: 150, warmupDays: 0 })), 150)
  })
})

test.group('Small helpers', () => {
  test('WAHA message ids reduce to their stable key', ({ assert }) => {
    assert.equal(wahaMessageKey('true_6281234567890@c.us_3EB0ABC'), '3EB0ABC')
    assert.equal(wahaMessageKey('false_123@lid_3EB0ABC'), '3EB0ABC')
    assert.equal(wahaMessageKey('3EB0ABC'), '3EB0ABC')
  })

  test('CSV cells are quoted and formula-safe', ({ assert }) => {
    assert.equal(csvCell(null), '')
    assert.equal(csvCell('plain'), 'plain')
    assert.equal(csvCell('a,b'), '"a,b"')
    assert.equal(csvCell('say "hi"'), '"say ""hi"""')
    assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
    assert.equal(csvCell('@cmd'), "'@cmd")
    assert.equal(csvCell('+6281234567890'), '+6281234567890')
  })
})
