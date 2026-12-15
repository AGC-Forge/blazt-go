import vine from '@vinejs/vine'
import { countries } from 'countries-list'
import { countryProviders } from '#services/phone-generator/provider-data'

const countryCodes = Object.keys(countries)

export const generateNumbersValidator = vine.create({
  country: vine.string().trim().in(countryCodes),
  count: vine.number().min(1).max(1000),
  provider: vine
    .string()
    .trim()
    .toLowerCase()
    .in([
      // Hanya validasi jika country = ID dan provider disebut.
      // Untuk negara lain, provider belum didukung — akan ditolak di controller.
      ...Object.values(countryProviders).flatMap((list) => list.map((p) => p.key)),
    ])
    .optional(),
})
