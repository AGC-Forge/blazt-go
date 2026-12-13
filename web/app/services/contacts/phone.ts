import {
  parsePhoneNumberFromString,
  getCountries,
  getCountryCallingCode,
  type CountryCode,
} from 'libphonenumber-js/max'

export type NormalizedPhone = { e164: string; country: string | null }

const COUNTRIES = new Set<string>(getCountries())

export function isCountryCode(value: string | null | undefined): value is CountryCode {
  return !!value && COUNTRIES.has(value.toUpperCase())
}

function tryParse(text: string, country?: CountryCode): NormalizedPhone | null {
  const parsed = parsePhoneNumberFromString(text, country)
  if (!parsed || !parsed.isValid()) return null
  return { e164: parsed.number, country: parsed.country ?? null }
}

/**
 * Normalizes a phone number typed in any common form to E.164.
 *   "+62 812-3456-7890", "0062812...", "62812..." -> +62812...
 *   "0812..." -> uses `defaultCountry` (the national trunk prefix).
 * Returns null when it is not a valid number.
 */
export function normalizePhone(
  raw: string,
  defaultCountry?: string | null
): NormalizedPhone | null {
  const trimmed = raw.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 6 || digits.length > 17) return null

  const country = isCountryCode(defaultCountry)
    ? (defaultCountry.toUpperCase() as CountryCode)
    : undefined

  if (trimmed.startsWith('+')) return tryParse(`+${digits}`)
  if (digits.startsWith('00')) return tryParse(`+${digits.slice(2)}`)

  // A leading 0 is a national trunk prefix: needs the default country.
  if (digits.startsWith('0')) return country ? tryParse(digits, country) : null

  // No prefix: "628123..." already carries the default country's code;
  // "8123..." is a local number of the default country; anything else is
  // read as an international number without its "+".
  if (country) {
    if (digits.startsWith(getCountryCallingCode(country))) {
      const intl = tryParse(`+${digits}`)
      if (intl) return intl
    }
    const local = tryParse(digits, country)
    if (local) return local
  }
  return tryParse(`+${digits}`)
}
