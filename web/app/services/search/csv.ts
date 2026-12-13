/**
 * Quote a CSV cell. A leading = + - @ (or tab/CR) is prefixed with ' so
 * spreadsheets don't run the cell as a formula; a plain +E.164 phone is left as is.
 */
export function csvCell(value: unknown) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (/^[=+\-@\t\r]/.test(text) && !/^\+\d+$/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
