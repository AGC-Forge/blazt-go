import type { HttpContext } from '@adonisjs/core/http'
import Channel from '#models/channel'
import DeviceService, { DeviceError } from '#services/devices/device_service'
import DeviceTransformer from '#transformers/device_transformer'
import AuditService from '#services/admin/audit_service'
import QuotaService from '#services/admin/quota_service'
import {
  createMetaDeviceValidator,
  createWahaDeviceValidator,
  pairingCodeValidator,
  renameDeviceValidator,
} from '#validators/device'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default class DevicesController {
  async index({ inertia, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const all = await Channel.query()
      .withScopes((s) => s.ownedBy(user.id))
      .orderBy('created_at', 'desc')

    const devices = all.filter((d) => !d.isRemoved)
    const online = devices.filter((d) => d.isConnected).length

    return inertia.render('app/devices/index', {
      devices: DeviceTransformer.transform(devices),
      stats: {
        total: devices.length,
        online,
        offline: devices.length - online,
        removed: all.length - devices.length,
      },
    })
  }

  async store(ctx: HttpContext) {
    const { request, auth, response } = ctx
    const user = auth.getUserOrFail()
    await QuotaService.assert(user, 'devices')
    return this.#handle(ctx, async () => {
      const channel =
        request.input('type') === 'whatsapp_meta'
          ? await DeviceService.createMeta(
              user.id,
              await request.validateUsing(createMetaDeviceValidator)
            )
          : await DeviceService.createWaha(
              user.id,
              await request.validateUsing(createWahaDeviceValidator)
            )
      await AuditService.log(ctx, 'device.created', {
        subject: { type: 'device', id: channel.id, label: channel.name },
        meta: { type: channel.type },
      })
      return response.created({ device: await DeviceService.toJson(channel) })
    })
  }

  async update(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    const { name } = await ctx.request.validateUsing(renameDeviceValidator)
    channel.name = name
    await channel.save()
    await DeviceService.publish(channel)
    return { device: await DeviceService.toJson(channel) }
  }

  async qr(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    return this.#handle(ctx, async () => {
      const result = await DeviceService.qr(channel)
      return { ...result, device: await DeviceService.toJson(channel) }
    })
  }

  async pairingCode(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    const { phoneNumber } = await ctx.request.validateUsing(pairingCodeValidator)
    return this.#handle(ctx, async () => ({
      code: await DeviceService.pairingCode(channel, phoneNumber),
    }))
  }

  async sync(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    return this.#handle(ctx, async () => ({
      device: await DeviceService.toJson(await DeviceService.sync(channel)),
    }))
  }

  async reconnect(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    return this.#handle(ctx, async () => ({
      device: await DeviceService.toJson(await DeviceService.reconnect(channel)),
    })).then(async (result) => {
      if (result && 'device' in result)
        await AuditService.log(ctx, 'device.reconnect', {
          subject: { type: 'device', id: channel.id, label: channel.name },
        })
      return result
    })
  }

  async restart(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    return this.#handle(ctx, async () => ({
      device: await DeviceService.toJson(await DeviceService.restart(channel)),
    })).then(async (result) => {
      if (result && 'device' in result)
        await AuditService.log(ctx, 'device.restart', {
          subject: { type: 'device', id: channel.id, label: channel.name },
        })
      return result
    })
  }

  async logout(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    return this.#handle(ctx, async () => ({
      device: await DeviceService.toJson(await DeviceService.logout(channel)),
    })).then(async (result) => {
      if (result && 'device' in result)
        await AuditService.log(ctx, 'device.logout', {
          subject: { type: 'device', id: channel.id, label: channel.name },
        })
      return result
    })
  }

  async destroy(ctx: HttpContext) {
    const channel = await this.#find(ctx)
    await DeviceService.remove(channel)
    await AuditService.log(ctx, 'device.removed', {
      subject: { type: 'device', id: channel.id, label: channel.name },
    })
    return ctx.response.noContent()
  }

  /** An active device of the current user, or 404. */
  async #find({ auth, params, response }: HttpContext) {
    const user = auth.getUserOrFail()
    if (!UUID.test(String(params.id))) return response.abort({ message: 'Not found' }, 404)
    return Channel.query()
      .withScopes((s) => {
        s.ownedBy(user.id)
        s.active()
      })
      .where('id', params.id)
      .firstOrFail()
  }

  /** Turns DeviceError into a translated 422. */
  async #handle<T>({ response, i18n }: HttpContext, action: () => Promise<T>) {
    try {
      return await action()
    } catch (error) {
      if (error instanceof DeviceError) {
        return response.unprocessableEntity({
          code: error.code,
          message: i18n.t(`messages.devices.errors.${error.code}`, {}, error.message),
          detail: error.message !== error.code ? error.message : undefined,
        })
      }
      throw error
    }
  }
}
