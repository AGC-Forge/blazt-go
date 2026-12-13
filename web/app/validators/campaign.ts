import vine from '@vinejs/vine'

const ids = () => vine.array(vine.string().uuid()).minLength(1).maxLength(50).distinct()

export const audienceValidator = vine.create({
  contactGroupIds: ids(),
})

export const runCampaignValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  channelIds: ids(),
  contactGroupIds: ids(),
  templateGroupId: vine.string().uuid(),
  intervalMin: vine.number().min(1).max(3600),
  intervalMax: vine.number().min(1).max(3600),
  maxRecipients: vine.number().min(1).max(1_000_000).optional().nullable(),
})

export const recipientsValidator = vine.create({
  status: vine
    .enum(['pending', 'sending', 'sent', 'delivered', 'read', 'failed', 'skipped'] as const)
    .optional(),
  q: vine.string().trim().maxLength(50).optional(),
  page: vine.number().min(1).optional(),
})
