const parse = (value) => {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const messageOf = (value) => value?.error || value?.err || value?.message || value?.reason || ''

/** Text for the "Return" line of a transaction. */
export function describeResult({ status, result }) {
  if (result === null || result === undefined || result === '') return '-'
  const parsed = parse(result)
  if (typeof parsed === 'string') return parsed
  if (status === 'error') {
    const nested = parse(parsed?.ret)
    const message = messageOf(parsed) || (typeof nested === 'string' ? nested : messageOf(nested))
    if (message) return String(message)
  }
  return JSON.stringify(parsed, null, 2)
}
