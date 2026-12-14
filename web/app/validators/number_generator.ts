import vine from '@vinejs/vine'
import { countries } from 'countries-list'

const countryCodes = Object.keys(countries)

export const generateNumbersValidator = vine.create({
  country: vine.string().trim().in(countryCodes),
  count: vine.number().min(1).max(1000),
})
