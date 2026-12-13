import vine from '@vinejs/vine'

const name = () => vine.string().trim().minLength(2).maxLength(60)
const phone = () =>
  vine
    .string()
    .trim()
    .regex(/^\+?[\d\s-]{8,20}$/)

export const createWahaDeviceValidator = vine.create({
  type: vine.literal('whatsapp_waha'),
  name: name(),
  method: vine.enum(['qr', 'pairing_code'] as const),
  phoneNumber: phone().optional().requiredWhen('method', '=', 'pairing_code'),
})

export const createMetaDeviceValidator = vine.create({
  type: vine.literal('whatsapp_meta'),
  name: name(),
  accessToken: vine.string().trim().minLength(20).maxLength(1024),
  phoneNumberId: vine
    .string()
    .trim()
    .regex(/^\d{5,30}$/),
  wabaId: vine
    .string()
    .trim()
    .regex(/^\d{5,30}$/),
})

export const renameDeviceValidator = vine.create({ name: name() })

export const pairingCodeValidator = vine.create({ phoneNumber: phone().optional() })
