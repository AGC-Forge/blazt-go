import { MessageTemplateSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import MediaFile from '#models/media_file'
import WabaTemplate from '#models/waba_template'

export const TEMPLATE_TYPES = ['text', 'media', 'poll', 'waba'] as const
export type TemplateType = (typeof TEMPLATE_TYPES)[number]

export type PollContent = { question: string; options: string[]; multiple: boolean }
/** Values for a WABA template's {{1}}, {{2}}… placeholders; may use {name} / {phone}. */
export type WabaParams = { header: string[]; body: string[] }

const json = (value: unknown) =>
  value === null || value === undefined ? null : JSON.stringify(value)

export default class MessageTemplate extends MessageTemplateSchema {
  @column({ prepare: json })
  declare poll: PollContent | null

  @column({ prepare: json })
  declare wabaParams: WabaParams | null

  @belongsTo(() => MediaFile)
  declare mediaFile: BelongsTo<typeof MediaFile>

  @belongsTo(() => WabaTemplate)
  declare wabaTemplate: BelongsTo<typeof WabaTemplate>
}
