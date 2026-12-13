import vine from '@vinejs/vine'
import { TEMPLATE_TYPES } from '#models/message_template'
import { MEDIA_MIMES } from '#services/templates/media_service'

export const templateGroupValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(100),
  description: vine.string().trim().maxLength(500).optional(),
})

export const templateValidator = vine.create({
  groupId: vine.string().uuid(),
  name: vine.string().trim().minLength(1).maxLength(100),
  type: vine.enum(TEMPLATE_TYPES),
  body: vine.string().maxLength(5000).optional().nullable(),
  mediaFileId: vine.string().uuid().optional().nullable(),
  poll: vine
    .object({
      question: vine.string().trim().maxLength(255),
      options: vine.array(vine.string().trim().maxLength(100)).maxLength(12),
      multiple: vine.boolean().optional(),
    })
    .optional()
    .nullable(),
  wabaTemplateId: vine.string().uuid().optional().nullable(),
  wabaParams: vine
    .object({
      header: vine.array(vine.string().maxLength(1000)).maxLength(10).optional(),
      body: vine.array(vine.string().maxLength(1000)).maxLength(30).optional(),
    })
    .optional()
    .nullable(),
})

export const uploadValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(255),
  mime: vine.enum(MEDIA_MIMES),
  size: vine.number().min(1),
})

export const syncWabaValidator = vine.create({
  channelId: vine.string().uuid(),
})
