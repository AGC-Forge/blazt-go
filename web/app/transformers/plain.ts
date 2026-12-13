import { BaseSerializer } from '@adonisjs/core/transformers'

/** Serializer without a `data` wrapper, for transformer output sent outside an HTTP response. */
class PlainSerializer extends BaseSerializer<{
  Wrap: undefined
  PaginationMetaData: Record<string, any>
}> {
  wrap: undefined = undefined
  definePaginationMetaData(metaData: unknown) {
    return metaData as Record<string, any>
  }
}

const serializer = new PlainSerializer()

/** Resolves a transformer resource (Item/Collection) to plain JSON data. */
export const toPlain = serializer.serializeWithoutWrapping.bind(serializer)
