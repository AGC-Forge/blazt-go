import { isCountryCode } from '#services/contacts/phone'

export type ParsedLine = { phone: string; name: string | null; country: string | null }

const SEPARATORS = /[,;\t|]/
const PHONE_LIKE = /^[+\d][\d\s().-]*$/
const HEADER_WORDS = /^(phone|number|nomor|no|hp|telepon|whatsapp|wa|name|nama|country|negara)$/i

/**
 * Reads one line of a TXT/CSV import. Accepted shapes, any separator of , ; tab |
 *   6281234567890
 *   6281234567890, Budi
 *   Budi, 6281234567890, ID
 * Returns null for blank lines, comments and header rows, or `invalid` when no
 * phone-like value is present.
 */
export function parseLine(line: string): ParsedLine | 'invalid' | null {
  const text = (line.charCodeAt(0) === 0xfeff ? line.slice(1) : line).trim()
  if (!text || text.startsWith('#')) return null

  const tokens = text
    .split(SEPARATORS)
    .map((t) =>
      t
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .trim()
    )
    .filter(Boolean)
  if (!tokens.length) return null

  const phoneIndex = tokens.findIndex((t) => PHONE_LIKE.test(t) && t.replace(/\D/g, '').length >= 6)
  if (phoneIndex === -1) {
    return tokens.every((t) => HEADER_WORDS.test(t)) ? null : 'invalid'
  }

  let country: string | null = null
  const rest: string[] = []
  tokens.forEach((token, index) => {
    if (index === phoneIndex) return
    if (!country && token.length === 2 && isCountryCode(token)) {
      country = token.toUpperCase()
      return
    }
    rest.push(token)
  })

  const name = rest.join(' ').replace(/\s+/g, ' ').slice(0, 150).trim() || null
  return { phone: tokens[phoneIndex], name, country }
}
