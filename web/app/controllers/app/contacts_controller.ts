import type { HttpContext } from '@adonisjs/core/http'
import { getCountries } from 'libphonenumber-js/max'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { readFile } from 'node:fs/promises'
import { errors as lucidErrors } from '@adonisjs/lucid'
import Contact from '#models/contact'
import ContactGroup from '#models/contact_group'
import ContactImport from '#models/contact_import'
import ContactService, { ContactError } from '#services/contacts/contact_service'
import ContactImportService from '#services/contacts/contact_import_service'
import AuditService from '#services/admin/audit_service'
import QuotaService, { QuotaError } from '#services/admin/quota_service'
import {
  bulkContactValidator,
  contactListValidator,
  contactValidator,
  groupValidator,
  importValidator,
} from '#validators/contact'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UNGROUPED = 'none'

type ContactRow = {
  id: string
  name: string | null
  phone: string
  country: string | null
  waStatus: string
  optedOut: boolean
  checkedAt: string | null
  createdAt: string | null
  groupIds: string[]
}

export default class ContactsController {
  /** Contacts page: filtered + paginated table, groups, stats. */
  async index({ inertia, auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    // A bad query string (hand-edited URL) falls back to no filters.
    const [invalid, parsed] = await contactListValidator.tryValidate(request.qs())
    const filters = invalid ? {} : parsed
    const page = filters.page ?? 1
    const perPage = filters.perPage ?? 25

    const query = Contact.query().where('user_id', user.id)
    if (filters.q) {
      const term = `%${filters.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
      const digits = filters.q.replace(/\D/g, '')
      query.where((q) => {
        q.whereILike('name', term)
        if (digits.length >= 3) q.orWhere('phone_e164', 'like', `%${digits}%`)
      })
    }
    if (filters.status) query.where('wa_status', filters.status)
    if (filters.country) query.where('country_code', filters.country)
    if (filters.optedOut) query.where('opted_out', filters.optedOut === 'yes')
    if (filters.group === UNGROUPED) {
      query.whereNotExists((sub) =>
        sub.from('contact_group_members').whereColumn('contact_id', 'contacts.id')
      )
    } else if (filters.group && UUID.test(filters.group)) {
      query.whereExists((sub) =>
        sub
          .from('contact_group_members')
          .whereColumn('contact_id', 'contacts.id')
          .where('group_id', filters.group!)
      )
    }

    switch (filters.sort) {
      case 'oldest':
        query.orderBy('created_at', 'asc')
        break
      case 'name':
        query.orderByRaw('name asc nulls last')
        break
      case 'phone':
        query.orderBy('phone_e164', 'asc')
        break
      default:
        query.orderBy('created_at', 'desc')
    }
    query.orderBy('id')

    const paginator = await query.paginate(page, perPage)
    const rows = paginator.all()
    const memberships = rows.length
      ? await db
          .from('contact_group_members')
          .whereIn(
            'contact_id',
            rows.map((c) => c.id)
          )
          .select('contact_id', 'group_id')
      : []
    const groupsOf = new Map<string, string[]>()
    for (const m of memberships) {
      groupsOf.set(m.contact_id, [...(groupsOf.get(m.contact_id) ?? []), m.group_id])
    }

    return inertia.render('app/tools/contacts/index', {
      contacts: {
        data: rows.map((c) => this.#row(c, groupsOf.get(c.id) ?? [])),
        meta: {
          total: paginator.total,
          page: paginator.currentPage,
          perPage: paginator.perPage,
          lastPage: paginator.lastPage,
        },
      },
      filters: { ...filters, page, perPage },
      groups: await this.#groups(user.id),
      stats: await this.#stats(user.id),
      countries: inertia.once(() => getCountries() as string[]),
      imports: await this.#recentImports(user.id),
    })
  }

  async store({ request, auth, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const input = await request.validateUsing(contactValidator)
    await QuotaService.assert(user, 'contacts')
    try {
      const { contact, existing } = await ContactService.addOne(user.id, input)
      const groupIds = await this.#groupIdsOf(contact.id)
      return response.status(existing ? 200 : 201).send({
        contact: this.#row(contact, groupIds),
        existing,
      })
    } catch (error) {
      return this.#contactError(error, response, i18n)
    }
  }

  async update({ request, auth, params, response, i18n }: HttpContext) {
    const contact = await this.#find(auth.getUserOrFail().id, params.id)
    const input = await request.validateUsing(contactValidator)
    try {
      await ContactService.update(contact, input)
      return { contact: this.#row(contact, await this.#groupIdsOf(contact.id)) }
    } catch (error) {
      return this.#contactError(error, response, i18n)
    }
  }

  async destroy({ auth, params, response }: HttpContext) {
    const contact = await this.#find(auth.getUserOrFail().id, params.id)
    await contact.delete()
    return response.noContent()
  }

  /** Delete / group / opt-out many contacts at once (ids from the current page selection). */
  async bulk(ctx: HttpContext) {
    const { request, auth } = ctx
    const user = auth.getUserOrFail()
    const { action, ids, groupId } = await request.validateUsing(bulkContactValidator)
    const rows = await Contact.query().where('user_id', user.id).whereIn('id', ids).select('id')
    const owned = rows.map((c) => c.id)
    const groupIds = groupId ? await ContactService.ownGroupIds(user.id, [groupId]) : []

    switch (action) {
      case 'delete':
        await Contact.query().whereIn('id', owned).delete()
        await AuditService.log(ctx, 'contacts.bulk_deleted', { meta: { count: owned.length } })
        break
      case 'add_to_group':
        await ContactService.addToGroups(groupIds, owned)
        break
      case 'remove_from_group':
        await ContactService.removeFromGroups(groupIds, owned)
        break
      case 'opt_out':
      case 'opt_in':
        await Contact.query()
          .whereIn('id', owned)
          .update({
            opted_out: action === 'opt_out',
            opted_out_at: action === 'opt_out' ? DateTime.now().toSQL() : null,
            updated_at: DateTime.now().toSQL(),
          })
    }
    return { affected: owned.length }
  }

  // --- groups ---------------------------------------------------------------

  async storeGroup({ request, auth, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const input = await request.validateUsing(groupValidator)
    if (await this.#groupNameTaken(user.id, input.name)) {
      return this.#groupNameError(response, i18n)
    }
    const group = await ContactGroup.create({ userId: user.id, ...input })
    return response.created({
      group: { id: group.id, name: group.name, description: group.description, count: 0 },
    })
  }

  async updateGroup({ request, auth, params, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const group = await this.#findGroup(user.id, params.id)
    const input = await request.validateUsing(groupValidator)
    if (await this.#groupNameTaken(user.id, input.name, group.id)) {
      return this.#groupNameError(response, i18n)
    }
    group.merge({ name: input.name, description: input.description ?? null })
    await group.save()
    return { group: { id: group.id, name: group.name, description: group.description } }
  }

  /** Deletes the group only; its contacts stay. */
  async destroyGroup(ctx: HttpContext) {
    const { auth, params, response } = ctx
    const group = await this.#findGroup(auth.getUserOrFail().id, params.id)
    await group.delete()
    await AuditService.log(ctx, 'contact_group.deleted', {
      subject: { type: 'contact_group', id: group.id, label: group.name },
    })
    return response.noContent()
  }

  // --- imports --------------------------------------------------------------

  async storeImport(ctx: HttpContext) {
    const { request, auth, response, i18n } = ctx
    const user = auth.getUserOrFail()
    const input = await request.validateUsing(importValidator)
    if (!user.isAdmin && (await QuotaService.remaining(user.id, 'contacts')) <= 0) {
      const limits = await QuotaService.limits(user)
      throw new QuotaError('contacts', limits.contacts)
    }

    let content: Buffer
    let fileName: string | null = null
    let source: 'txt' | 'csv' | 'bulk' = 'bulk'
    if (input.file) {
      content = await readFile(input.file.tmpPath!)
      fileName = input.file.clientName
      source = input.file.extname === 'csv' ? 'csv' : 'txt'
    } else {
      content = Buffer.from(input.text ?? '', 'utf8')
    }
    if (!content.toString('utf8').trim()) {
      return response.unprocessableEntity({
        code: 'empty_import',
        message: i18n.t('messages.contacts.errors.empty_import', {}, 'Nothing to import'),
      })
    }

    const record = await ContactImportService.start(user.id, {
      source,
      content,
      fileName,
      groupId: input.groupId,
      defaultCountry: input.defaultCountry,
    })
    await AuditService.log(ctx, 'contacts.imported', {
      subject: { type: 'contact_import', id: record.id, label: fileName ?? source },
      meta: { source, groupId: input.groupId ?? null },
    })
    return response.accepted({ import: ContactImportService.toJson(record) })
  }

  async showImport({ auth, params, response }: HttpContext) {
    if (!UUID.test(String(params.id))) return response.notFound()
    const record = await ContactImport.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .firstOrFail()
    return { import: ContactImportService.toJson(record) }
  }

  // --- helpers --------------------------------------------------------------

  #row(c: Contact, groupIds: string[]): ContactRow {
    return {
      id: c.id,
      name: c.name,
      phone: c.phoneE164,
      country: c.countryCode,
      waStatus: c.waStatus,
      optedOut: c.optedOut,
      checkedAt: c.checkedAt?.toISO() ?? null,
      createdAt: c.createdAt?.toISO() ?? null,
      groupIds,
    }
  }

  async #groupIdsOf(contactId: string) {
    const rows = await db
      .from('contact_group_members')
      .where('contact_id', contactId)
      .select('group_id')
    return rows.map((r) => r.group_id as string)
  }

  async #groups(userId: string) {
    const rows = await db
      .from('contact_groups as g')
      .leftJoin('contact_group_members as m', 'm.group_id', 'g.id')
      .where('g.user_id', userId)
      .groupBy('g.id')
      .orderBy('g.name')
      .select('g.id', 'g.name', 'g.description')
      .count('m.contact_id as count')
    return rows.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      description: (r.description as string | null) ?? null,
      count: Number(r.count),
    }))
  }

  async #stats(userId: string) {
    const [row] = await db
      .from('contacts')
      .where('user_id', userId)
      .select(
        db.raw('count(*)::int as total'),
        db.raw("count(*) filter (where wa_status = 'not_checked')::int as not_checked"),
        db.raw("count(*) filter (where wa_status = 'active')::int as active"),
        db.raw("count(*) filter (where wa_status = 'inactive')::int as inactive"),
        db.raw('count(*) filter (where opted_out)::int as opted_out')
      )
    return {
      total: row.total as number,
      notChecked: row.not_checked as number,
      active: row.active as number,
      inactive: row.inactive as number,
      optedOut: row.opted_out as number,
    }
  }

  async #recentImports(userId: string) {
    const rows = await ContactImport.query()
      .where('user_id', userId)
      .orderBy('created_at', 'desc')
      .limit(5)
    return rows.map((r) => ContactImportService.toJson(r))
  }

  async #find(userId: string, id: string) {
    if (!UUID.test(String(id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return Contact.query().where('user_id', userId).where('id', id).firstOrFail()
  }

  async #findGroup(userId: string, id: string) {
    if (!UUID.test(String(id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return ContactGroup.query().where('user_id', userId).where('id', id).firstOrFail()
  }

  async #groupNameTaken(userId: string, name: string, exceptId?: string) {
    const query = ContactGroup.query()
      .where('user_id', userId)
      .whereRaw('lower(name) = lower(?)', [name])
    if (exceptId) query.whereNot('id', exceptId)
    return !!(await query.first())
  }

  #groupNameError(response: HttpContext['response'], i18n: HttpContext['i18n']) {
    return response.unprocessableEntity({
      errors: [
        {
          field: 'name',
          rule: 'unique',
          message: i18n.t('messages.contacts.errors.group_exists', {}, 'Group name already exists'),
        },
      ],
    })
  }

  #contactError(error: unknown, response: HttpContext['response'], i18n: HttpContext['i18n']) {
    if (error instanceof ContactError) {
      const message = i18n.t(`messages.contacts.errors.${error.code}`, {}, error.code)
      return response.unprocessableEntity({
        code: error.code,
        message,
        errors: [{ field: 'phone', rule: error.code, message }],
      })
    }
    throw error
  }
}
