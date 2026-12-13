import { MediaFileSchema } from '#database/schema'

export type MediaFileStatus = 'pending' | 'ready' | 'deleting'

export default class MediaFile extends MediaFileSchema {
  get isReady() {
    return this.status === 'ready'
  }
}
