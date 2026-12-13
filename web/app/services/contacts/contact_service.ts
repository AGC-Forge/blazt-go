import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Contact from '#models/contact'
import ContactGroup from '#models/contact_group'
import { normalizePhone } from '#services/contacts/phone'

export class ContactError extends Error {
  constructor(public code: string) {
    super(code)
    this.name = 'ContactError'
  }
}

export type UpsertRow = { name: string | null; phoneE164: string; country: string | null }
export type UpsertResult = { ids: string[]; created: number; existing: number }

type Client = TransactionClientContract | typeof db

export default class ContactService {
  /** Group ids that belong to the user (others are dropped silently). */
  static async ownGroupIds(userId: string, groupIds: string[] | undefined | null) {
    if (!groupIds?.length) return []
    const rows = await ContactGroup.query()
      .where('user_id', userId)
      .whereIn('id', groupIds)
      .select('id')
    return rows.map((g) => g.id)
  }

  /**
   * Inserts contacts, skipping numbers the user already has. An existing
   * contact keeps its name unless it had none. One round trip per call.
   */
  static async upsert(userId: string, rows: UpsertRow[], client: Client = db) {
    if (!rows.length) return { ids: [], created: 0, existing: 0 } satisfies UpsertResult
    const now = new Date()
    const placeholders = rows.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')
    const bindings = rows.flatMap((r) => [userId, r.name, r.phoneE164, r.country, now, now])
    const result = await client.rawQuery(
      `insert into contacts (user_id, name, phone_e164, country_code, created_at, updated_at)
       values ${placeholders}
       on conflict (user_id, phone_e164) do update
         set name = coalesce(contacts.name, excluded.name)
       returning id, (xmax = 0) as inserted`,
      bindings
    )
    const returned = result.rows as { id: string; inserted: boolean }[]
    const created = returned.filter((r) => r.inserted).length
    return {
      ids: returned.map((r) => r.id),
      created,
      existing: returned.length - created,
    } satisfies UpsertResult
  }

  /** Adds contacts to groups; members already in a group are skipped. */
  static async addToGroups(groupIds: string[], contactIds: string[], client: Client = db) {
    if (!groupIds.length || !contactIds.length) return
    for (const groupId of groupIds) {
      for (let i = 0; i < contactIds.length; i += 5000) {
        const slice = contactIds.slice(i, i + 5000)
        await client.rawQuery(
          `insert into contact_group_members (group_id, contact_id, created_at)
           select ?, unnest(?::uuid[]), now()
           on conflict (group_id, contact_id) do nothing`,
          [groupId, slice]
        )
      }
    }
  }

  static async removeFromGroups(groupIds: string[], contactIds: string[], client: Client = db) {
    if (!groupIds.length || !contactIds.length) return
    await client
      .from('contact_group_members')
      .whereIn('group_id', groupIds)
      .whereIn('contact_id', contactIds)
      .delete()
  }

  /** Normalizes or throws `invalid_phone`. */
  static normalize(phone: string, defaultCountry?: string | null) {
    const normalized = normalizePhone(phone, defaultCountry)
    if (!normalized) throw new ContactError('invalid_phone')
    return normalized
  }

  /** Adds one contact; an existing number is reused and added to the groups. */
  static async addOne(
    userId: string,
    input: { name?: string | null; phone: string; country?: string | null; groupIds?: string[] }
  ): Promise<{ contact: Contact; existing: boolean }> {
    const normalized = this.normalize(input.phone, input.country)
    const groupIds = await this.ownGroupIds(userId, input.groupIds)
    return db.transaction(async (trx) => {
      const result = await this.upsert(
        userId,
        [
          {
            name: input.name?.trim() || null,
            phoneE164: normalized.e164,
            country: normalized.country,
          },
        ],
        trx
      )
      await this.addToGroups(groupIds, result.ids, trx)
      const contact = await Contact.query({ client: trx }).where('id', result.ids[0]).firstOrFail()
      return { contact, existing: result.existing > 0 }
    })
  }

  static async update(
    contact: Contact,
    input: { name?: string | null; phone: string; country?: string | null; groupIds?: string[] }
  ) {
    const normalized = this.normalize(input.phone, input.country ?? contact.countryCode)
    if (normalized.e164 !== contact.phoneE164) {
      const taken = await Contact.query()
        .where('user_id', contact.userId)
        .where('phone_e164', normalized.e164)
        .whereNot('id', contact.id)
        .first()
      if (taken) throw new ContactError('duplicate')
      // A new number has not been checked on WhatsApp yet.
      contact.merge({ waStatus: 'not_checked', checkedAt: null })
    }
    contact.merge({
      name: input.name?.trim() || null,
      phoneE164: normalized.e164,
      countryCode: normalized.country,
    })
    await contact.save()
    if (input.groupIds) {
      const groupIds = await this.ownGroupIds(contact.userId, input.groupIds)
      await contact.related('groups').sync(groupIds)
    }
    return contact
  }
}
