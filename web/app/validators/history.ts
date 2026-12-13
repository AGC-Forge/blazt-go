import vine from '@vinejs/vine'
import { HISTORY_STATUSES } from '#services/search/message_search'

const date = () =>
  vine
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()

export const historyFiltersValidator = vine.create({
  q: vine.string().trim().maxLength(100).optional(),
  status: vine.enum(HISTORY_STATUSES).optional(),
  campaignId: vine.string().uuid().optional(),
  channelId: vine.string().uuid().optional(),
  from: date(),
  to: date(),
  page: vine.number().min(1).max(10_000).optional(),
})

export const dashboardValidator = vine.create({
  days: vine.number().in([7, 14, 30]).optional(),
})
