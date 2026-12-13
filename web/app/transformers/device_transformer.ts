import type Channel from '#models/channel'
import { BaseTransformer } from '@adonisjs/core/transformers'

/** A device as the browser sees it. Never exposes credentials or secrets. */
export default class DeviceTransformer extends BaseTransformer<Channel> {
  toObject() {
    const settings = (this.resource.settings ?? {}) as Record<string, unknown>
    return {
      ...this.pick(this.resource, [
        'id',
        'name',
        'type',
        'status',
        'phoneNumber',
        'displayName',
        'connectMethod',
        'wahaSessionName',
        'lastError',
        'connectedAt',
        'lastSeenAt',
        'deletedAt',
        'createdAt',
      ]),
      // Meta phone number id (WABA devices only).
      phoneNumberId: this.resource.isMeta ? this.resource.externalId : null,
      wabaId: this.resource.isMeta ? ((settings.wabaId as string | undefined) ?? null) : null,
    }
  }
}
