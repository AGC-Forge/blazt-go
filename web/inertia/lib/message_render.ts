/**
 * Message text rendering shared by the sender and the template preview
 * (copy of app/services/templates/message_render.ts; keep them in step).
 *
 * - Variables: {name}, {phone} (case-insensitive). Unknown names stay as typed.
 * - Spintax: {Halo|Hai|Selamat pagi} picks one option; options may nest.
 *   A brace group without "|" is a variable, never spintax.
 */
export type RenderVars = { name?: string | null; phone?: string | null }

export const VARIABLES = ['name', 'phone'] as const

const MAX_DEPTH = 10

/** Resolves spintax, innermost groups first. */
export function spin(text: string, random: () => number = Math.random): string {
  let out = text
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    let changed = false
    out = out.replace(/\{([^{}]*\|[^{}]*)\}/g, (_match, inner: string) => {
      changed = true
      const options = inner.split('|')
      return options[Math.floor(random() * options.length)] ?? ''
    })
    if (!changed) break
  }
  return out
}

export function fillVariables(text: string, vars: RenderVars): string {
  return text.replace(/\{\s*(name|phone)\s*\}/gi, (match, key: string) => {
    const value = vars[key.toLowerCase() as keyof RenderVars]
    if (key.toLowerCase() === 'name') return value?.trim() || ''
    return value ?? match
  })
}

/** Variables first (so a name containing "|" is never spun), then spintax. */
export function renderMessage(text: string, vars: RenderVars, random?: () => number) {
  const filled = fillVariables(text, vars)
  return spin(filled, random)
    .replace(/[ \t]+([,.!?])/g, '$1') // "Halo , Budi" left by an empty {name}
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** Problems worth flagging before saving: unbalanced braces, empty spintax options. */
export function lintMessage(text: string): string[] {
  const issues: string[] = []
  let depth = 0
  for (const ch of text) {
    if (ch === '{') depth++
    if (ch === '}') depth--
    if (depth < 0) break
  }
  if (depth !== 0) issues.push('unbalanced_braces')
  if (/\{\s*\||\|\s*\}|\|\s*\|/.test(text)) issues.push('empty_option')
  return issues
}
