import type { HttpContext } from '@adonisjs/core/http'
import { getCountries } from 'libphonenumber-js/max'
import db from '@adonisjs/lucid/services/db'
import { errors as lucidErrors } from '@adonisjs/lucid'
import Channel from '#models/channel'
import ValidationRun from '#models/validation_run'
import ValidationService, { ValidationError } from '#services/validator/validation_service'
import {
  estimateValidator,
  exportValidator,
  resultsValidator,
  resumeValidationValidator,
  saveActiveValidator,
  startValidationValidator,
} from '#validators/validator'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RESULTS_PER_PAGE = 100

export default class ValidatorController {
  async index({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const [devices, groups, runs, stats] = await Promise.all([
      Channel.query()
        .where('user_id', user.id)
        .where('type', 'whatsapp_waha')
        .whereNull('deleted_at')
        .orderBy('name'),
      db
        .from('contact_groups as g')
        .leftJoin('contact_group_members as m', 'm.group_id', 'g.id')
        .where('g.user_id', user.id)
        .groupBy('g.id')
        .orderBy('g.name')
        .select('g.id', 'g.name')
        .count('m.contact_id as count'),
      ValidationRun.query().where('user_id', user.id).orderBy('created_at', 'desc').limit(20),
      db
        .from('contacts')
        .where('user_id', user.id)
        .select(
          db.raw('count(*)::int as total'),
          db.raw("count(*) filter (where wa_status = 'not_checked')::int as not_checked"),
          db.raw("count(*) filter (where wa_status = 'active')::int as active"),
          db.raw("count(*) filter (where wa_status = 'inactive')::int as inactive")
        ),
    ])

    return inertia.render('app/tools/validator/index', {
      devices: devices.map((d) => ({
        id: d.id,
        name: d.name,
        status: d.status,
        phoneNumber: d.phoneNumber,
      })),
      groups: groups.map((g) => ({
        id: g.id as string,
        name: g.name as string,
        count: Number(g.count),
      })),
      runs: runs.map((r) => ValidationService.toJson(r)),
      contactStats: {
        total: stats[0].total as number,
        notChecked: stats[0].not_checked as number,
        active: stats[0].active as number,
        inactive: stats[0].inactive as number,
      },
      countries: inertia.once(() => getCountries() as string[]),
    })
  }

  async estimate({ request, auth }: HttpContext) {
    const input = await request.validateUsing(estimateValidator)
    return { count: await ValidationService.estimate(auth.getUserOrFail().id, input) }
  }

  async store({ request, auth, response, i18n }: HttpContext) {
    const user = auth.getUserOrFail()
    const input = await request.validateUsing(startValidationValidator)
    try {
      const run =
        input.mode === 'database'
          ? await ValidationService.startDatabase(user.id, {
              channelId: input.channelId,
              speed: input.speed,
              groupId: input.groupId,
              statuses: input.statuses ?? ['not_checked'],
            })
          : await ValidationService.startManual(user.id, {
              channelId: input.channelId,
              speed: input.speed,
              text: input.text ?? '',
              defaultCountry: input.defaultCountry,
            })
      return response.created({ run: ValidationService.toJson(run) })
    } catch (error) {
      return this.#error(error, response, i18n)
    }
  }

  async cancel(ctx: HttpContext) {
    const run = await this.#find(ctx)
    return { run: ValidationService.toJson(await ValidationService.cancel(run)) }
  }

  async resume(ctx: HttpContext) {
    const run = await this.#find(ctx)
    const { channelId } = await ctx.request.validateUsing(resumeValidationValidator)
    try {
      return { run: ValidationService.toJson(await ValidationService.resume(run, channelId)) }
    } catch (error) {
      return this.#error(error, ctx.response, ctx.i18n)
    }
  }

  async destroy(ctx: HttpContext) {
    const run = await this.#find(ctx)
    if (run.isActive) await ValidationService.cancel(run)
    await run.delete()
    return ctx.response.noContent()
  }

  async results(ctx: HttpContext) {
    const run = await this.#find(ctx)
    const { status, page = 1 } = await resultsValidator.validate(ctx.request.qs())
    const query = db
      .from('validation_results as r')
      .leftJoin('contacts as c', 'c.id', 'r.contact_id')
      .where('r.run_id', run.id)
      .orderBy('r.id')
      .select('r.phone_e164 as phone', 'r.status', 'r.checked_at as checkedAt', 'c.name')
    if (status) query.where('r.status', status)
    const paginator = await query.paginate(page, RESULTS_PER_PAGE)
    return {
      run: ValidationService.toJson(run),
      data: paginator.all(),
      meta: {
        total: paginator.total,
        page: paginator.currentPage,
        lastPage: paginator.lastPage,
        perPage: paginator.perPage,
      },
    }
  }

  /** Numbers of a run as a TXT file, one per line (also used for "copy"). */
  async export(ctx: HttpContext) {
    const run = await this.#find(ctx)
    const { status = 'active' } = await exportValidator.validate(ctx.request.qs())
    const query = db
      .from('validation_results')
      .where('run_id', run.id)
      .orderBy('id')
      .select('phone_e164')
    if (status !== 'all') query.where('status', status)
    const rows = await query
    const body = rows.map((r) => r.phone_e164.replace(/^\+/, '')).join('\n')
    const stamp = (run.createdAt?.toFormat('yyyyLLdd-HHmm') ?? 'run').toString()
    ctx.response.header('Content-Type', 'text/plain; charset=utf-8')
    if (ctx.request.input('download')) {
      ctx.response.header(
        'Content-Disposition',
        `attachment; filename="numbers-${status}-${stamp}.txt"`
      )
    }
    return body ? `${body}\n` : ''
  }

  async saveActive(ctx: HttpContext) {
    const run = await this.#find(ctx)
    const { groupId } = await ctx.request.validateUsing(saveActiveValidator)
    return ValidationService.saveActive(run, groupId)
  }

  async #find({ auth, params }: HttpContext) {
    if (!UUID.test(String(params.id))) throw new lucidErrors.E_ROW_NOT_FOUND()
    return ValidationRun.query()
      .where('user_id', auth.getUserOrFail().id)
      .where('id', params.id)
      .firstOrFail()
  }

  #error(error: unknown, response: HttpContext['response'], i18n: HttpContext['i18n']) {
    if (error instanceof ValidationError) {
      return response.unprocessableEntity({
        code: error.code,
        message: i18n.t(`messages.validator.errors.${error.code}`, {}, error.code),
      })
    }
    throw error
  }
}
