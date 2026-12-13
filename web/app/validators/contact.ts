import vine from '@vinejs/vine'

const uuid = () => vine.string().uuid()
const country = () =>
  vine
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .toUpperCase()

export const groupValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(100),
  description: vine.string().trim().maxLength(255).optional(),
})

export const contactValidator = vine.create({
  name: vine.string().trim().maxLength(150).optional(),
  phone: vine.string().trim().minLength(6).maxLength(30),
  country: country().optional(),
  groupIds: vine.array(uuid()).maxLength(100).optional(),
})

export const contactListValidator = vine.create({
  q: vine.string().trim().maxLength(100).optional(),
  group: vine.string().trim().optional(),
  status: vine.enum(['not_checked', 'active', 'inactive'] as const).optional(),
  country: country().optional(),
  optedOut: vine.enum(['yes', 'no'] as const).optional(),
  page: vine.number().min(1).optional(),
  perPage: vine.number().in([10, 25, 50, 100]).optional(),
  sort: vine.enum(['newest', 'oldest', 'name', 'phone'] as const).optional(),
})

export const bulkContactValidator = vine.create({
  action: vine.enum(['delete', 'add_to_group', 'remove_from_group', 'opt_out', 'opt_in'] as const),
  ids: vine.array(uuid()).minLength(1).maxLength(1000),
  groupId: uuid().optional().requiredWhen('action', 'in', ['add_to_group', 'remove_from_group']),
})

export const importValidator = vine.create({
  file: vine
    .file({ size: '5mb', extnames: ['txt', 'csv'] })
    .optional()
    .requiredIfMissing('text'),
  text: vine.string().maxLength(2_000_000).optional(),
  groupId: uuid().optional(),
  defaultCountry: country().optional(),
})
