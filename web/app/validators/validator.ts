import vine from '@vinejs/vine'

const statuses = () =>
  vine
    .array(vine.enum(['not_checked', 'active', 'inactive'] as const))
    .minLength(1)
    .distinct()

export const estimateValidator = vine.create({
  groupId: vine.string().uuid().optional(),
  statuses: statuses(),
})

export const startValidationValidator = vine.create({
  mode: vine.enum(['database', 'manual'] as const),
  channelId: vine.string().uuid(),
  speed: vine.enum(['safe', 'normal', 'fast'] as const),
  groupId: vine.string().uuid().optional(),
  statuses: statuses().optional().requiredWhen('mode', '=', 'database'),
  text: vine.string().maxLength(2_000_000).optional().requiredWhen('mode', '=', 'manual'),
  defaultCountry: vine
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .toUpperCase()
    .optional(),
})

export const resumeValidationValidator = vine.create({
  channelId: vine.string().uuid().optional(),
})

export const resultsValidator = vine.create({
  status: vine.enum(['pending', 'active', 'inactive', 'error'] as const).optional(),
  page: vine.number().min(1).optional(),
})

export const exportValidator = vine.create({
  status: vine.enum(['active', 'inactive', 'error', 'all'] as const).optional(),
})

export const saveActiveValidator = vine.create({
  groupId: vine.string().uuid().optional(),
})
