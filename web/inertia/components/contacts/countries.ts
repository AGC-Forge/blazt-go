/** Flag emoji for an ISO 3166-1 alpha-2 code ("ID" -> 🇮🇩). Pages show <CountryFlag> instead. */
export function flag(code: string | null | undefined): string {
  if (!code || code.length !== 2) return ''
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)))
}

const cache = new Map<string, Intl.DisplayNames>()

/** Country name in the UI language ("ID" -> "Indonesia"). */
export function countryName(code: string | null | undefined, locale = 'en'): string {
  if (!code) return ''
  try {
    let names = cache.get(locale)
    if (!names) {
      names = new Intl.DisplayNames([locale], { type: 'region' })
      cache.set(locale, names)
    }
    return names.of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

/** Countries sorted by name for a select, with the most common first. */
export function countryOptions(codes: string[], locale = 'en', pinned = ['ID']) {
  const all = codes
    .map((code) => ({ code, label: countryName(code, locale) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale))
  const top = pinned.flatMap((c) => all.filter((o) => o.code === c))
  return [...top, ...all.filter((o) => !pinned.includes(o.code))]
}
