import vine from '@vinejs/vine'
import db from '@adonisjs/lucid/services/db'

export type Quota = {
  devices: number // 0 = unlimited
  contacts: number
  activeCampaigns: number
  messagesPerDay: number
}

export const QUOTA_KEYS = ['devices', 'contacts', 'activeCampaigns', 'messagesPerDay'] as const

/** Global settings an admin controls (one jsonb row, key "global"). */
export type AppSettings = {
  registrationOpen: boolean
  maintenance: boolean
  maintenanceMessage: string
  /** Floor for the pause between messages; users cannot go lower. */
  minIntervalSeconds: number
  /** Default quota for every user without an override. */
  quota: Quota
  /** Days to keep manual validator results. */
  validationRetentionDays: number
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  registrationOpen: true,
  maintenance: false,
  maintenanceMessage: '',
  minIntervalSeconds: 5,
  quota: { devices: 5, contacts: 50_000, activeCampaigns: 5, messagesPerDay: 2000 },
  validationRetentionDays: 7,
}

const quotaNumber = () => vine.number().min(0).max(10_000_000)

export const quotaSchema = vine.object({
  devices: quotaNumber(),
  contacts: quotaNumber(),
  activeCampaigns: quotaNumber(),
  messagesPerDay: quotaNumber(),
})

export const appSettingsValidator = vine.create({
  registrationOpen: vine.boolean(),
  maintenance: vine.boolean(),
  maintenanceMessage: vine.string().trim().maxLength(500).optional(),
  minIntervalSeconds: vine.number().min(1).max(3600),
  quota: quotaSchema,
  validationRetentionDays: vine.number().min(1).max(365),
})

const KEY = 'global'
const CACHE_MS = 5000
let cache: { value: AppSettings; at: number } | null = null

function normalize(raw: Partial<AppSettings> | null | undefined): AppSettings {
  return {
    ...DEFAULT_APP_SETTINGS,
    ...(raw ?? {}),
    quota: { ...DEFAULT_APP_SETTINGS.quota, ...(raw?.quota ?? {}) },
  }
}

/**
 * Read through a short per-process cache: every request and send checks these,
 * and a change reaches the other processes within CACHE_MS.
 */
export default class AppSettingsService {
  static async get(): Promise<AppSettings> {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.value
    const row = await db.from('app_settings').where('key', KEY).first()
    const value = normalize(row?.value)
    cache = { value, at: Date.now() }
    return value
  }

  static async save(input: Partial<AppSettings>, updatedBy: string | null) {
    const value = normalize({ ...(await this.get()), ...input })
    await db
      .table('app_settings')
      .insert({
        key: KEY,
        value: JSON.stringify(value),
        updated_by: updatedBy,
        updated_at: new Date(),
      })
      .onConflict('key')
      .merge(['value', 'updated_by', 'updated_at'])
    cache = { value, at: Date.now() }
    return value
  }
}
