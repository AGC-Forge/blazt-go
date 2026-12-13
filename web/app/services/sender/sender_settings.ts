import vine from '@vinejs/vine'
import db from '@adonisjs/lucid/services/db'

/** Per-user sender settings; copied into each campaign when it starts. */
export type SenderSettings = {
  intervalMin: number // seconds between two messages
  intervalMax: number
  restEvery: number // take a break after this many messages (0 = never)
  restMinMinutes: number
  restMaxMinutes: number
  dailyLimit: number // per device per day
  warmupDays: number // new devices ramp up over this many days (0 = off)
  warmupStart: number
  hoursEnabled: boolean
  hoursStart: string // HH:mm
  hoursEnd: string
  timezone: string
  typing: boolean // WAHA "typing…" before sending
  typingMin: number
  typingMax: number
  markSeen: boolean
  deviceRotation: 'round_robin' | 'random' | 'least_used'
  templateRotation: 'random' | 'sequential'
  onlyActive: boolean // only numbers the validator marked active
  resendWindowDays: number // skip numbers messaged in the last N days (0 = off)
  retries: number
  retryDelaySeconds: number
  autoPauseFailures: number // pause after N failures in a row (0 = never)
  autoPauseOffline: boolean
  autoResumeOnline: boolean
  optOutEnabled: boolean
  stopKeywords: string[]
}

export const DEFAULT_SENDER_SETTINGS: SenderSettings = {
  intervalMin: 15,
  intervalMax: 45,
  restEvery: 25,
  restMinMinutes: 5,
  restMaxMinutes: 10,
  dailyLimit: 200,
  warmupDays: 7,
  warmupStart: 30,
  hoursEnabled: true,
  hoursStart: '08:00',
  hoursEnd: '20:00',
  timezone: 'Asia/Jakarta',
  typing: true,
  typingMin: 2,
  typingMax: 5,
  markSeen: false,
  deviceRotation: 'round_robin',
  templateRotation: 'random',
  onlyActive: true,
  resendWindowDays: 3,
  retries: 2,
  retryDelaySeconds: 60,
  autoPauseFailures: 5,
  autoPauseOffline: true,
  autoResumeOnline: true,
  optOutEnabled: true,
  stopKeywords: ['STOP', 'BERHENTI', 'UNSUBSCRIBE'],
}

const time = () => vine.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

export const senderSettingsValidator = vine.create({
  intervalMin: vine.number().min(1).max(3600),
  intervalMax: vine.number().min(1).max(3600),
  restEvery: vine.number().min(0).max(10_000),
  restMinMinutes: vine.number().min(0).max(240),
  restMaxMinutes: vine.number().min(0).max(240),
  dailyLimit: vine.number().min(1).max(100_000),
  warmupDays: vine.number().min(0).max(60),
  warmupStart: vine.number().min(1).max(100_000),
  hoursEnabled: vine.boolean(),
  hoursStart: time(),
  hoursEnd: time(),
  timezone: vine.string().maxLength(64),
  typing: vine.boolean(),
  typingMin: vine.number().min(0).max(30),
  typingMax: vine.number().min(0).max(30),
  markSeen: vine.boolean(),
  deviceRotation: vine.enum(['round_robin', 'random', 'least_used'] as const),
  templateRotation: vine.enum(['random', 'sequential'] as const),
  onlyActive: vine.boolean(),
  resendWindowDays: vine.number().min(0).max(365),
  retries: vine.number().min(0).max(10),
  retryDelaySeconds: vine.number().min(5).max(86_400),
  autoPauseFailures: vine.number().min(0).max(1000),
  autoPauseOffline: vine.boolean(),
  autoResumeOnline: vine.boolean(),
  optOutEnabled: vine.boolean(),
  stopKeywords: vine.array(vine.string().trim().minLength(1).maxLength(40)).maxLength(20),
})

/** Fixes ranges that are valid alone but not together (max < min, bad zone). */
export function normalizeSettings(input: Partial<SenderSettings>): SenderSettings {
  const s: SenderSettings = { ...DEFAULT_SENDER_SETTINGS, ...input }
  if (s.intervalMax < s.intervalMin) [s.intervalMin, s.intervalMax] = [s.intervalMax, s.intervalMin]
  if (s.restMaxMinutes < s.restMinMinutes) s.restMaxMinutes = s.restMinMinutes
  if (s.typingMax < s.typingMin) s.typingMax = s.typingMin
  if (s.warmupStart > s.dailyLimit) s.warmupStart = s.dailyLimit
  try {
    new Intl.DateTimeFormat('en', { timeZone: s.timezone })
  } catch {
    s.timezone = DEFAULT_SENDER_SETTINGS.timezone
  }
  s.stopKeywords = [...new Set(s.stopKeywords.map((k) => k.trim().toUpperCase()).filter(Boolean))]
  return s
}

export default class SenderSettingsService {
  static async get(userId: string): Promise<SenderSettings> {
    const row = await db.from('user_settings').where('user_id', userId).select('sender').first()
    return normalizeSettings(row?.sender ?? {})
  }

  static async save(userId: string, input: Partial<SenderSettings>) {
    const settings = normalizeSettings(input)
    await db.rawQuery(
      `insert into user_settings (user_id, sender, created_at, updated_at)
       values (?, ?::jsonb, now(), now())
       on conflict (user_id) do update set sender = excluded.sender, updated_at = now()`,
      [userId, JSON.stringify(settings)]
    )
    return settings
  }
}
