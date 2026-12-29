/** Reading and writing the values of a contract function's parameters. */

/** A value may sit under the parameter's name or under the name the contract uses. */
export const readParam = (params, p) => (p ? params?.[p.name] ?? params?.[p.payloadName || p.name] : undefined)

/** The entries that store a value under both names. */
export const paramEntry = (p, value) => ({ [p.name]: value, [p.payloadName || p.name]: value })

/** Finds a parameter by the contract's name for it. */
export const findParam = (fn, payloadName) =>
  fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === payloadName.toLowerCase())

export const isBlank = (value) => value === undefined || value === null || String(value).trim() === ''

export const isTrue = (value) => value === true || value === 1 || ['true', '1'].includes(String(value).toLowerCase())

/** Numbers as people type them, with a comma or a point. NaN when it is none. */
export const toNumber = (value) => parseFloat(String(value ?? '').replace(',', '.'))

/** Sent for a mandatory parameter that was left alone. */
export function mandatoryDefault(p) {
  if (!p?.mandatory) return ''
  if (p.default !== undefined) return p.default
  if (p.type === 'bool') return false
  if (p.type === 'number') return 0
  if (p.type === 'address') return 'hive:'
  return ''
}

export const bySortIndex = (a, b) =>
  (a.sortIndex ?? Infinity) === (b.sortIndex ?? Infinity)
    ? (a.name || '').localeCompare(b.name || '')
    : (a.sortIndex ?? Infinity) - (b.sortIndex ?? Infinity)

/** "@alice", "alice" and "hive:alice" all mean hive:alice; without a name it is empty. */
export function toAddress(value) {
  const name = String(value ?? '').trim().replace(/^(hive:|@)+/i, '').toLowerCase()
  return name ? `hive:${name}` : ''
}
