/** Raw on-chain amount -> "12.5", without trailing zeros. */
export function formatTokenBalance(balance, decimals) {
  if (!balance) return '0'
  if (!decimals) return String(Number(balance))
  const fixed = (balance / 10 ** decimals).toFixed(decimals)
  return fixed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

/** Account input: drops "@" and adds the "hive:" prefix. */
export function normalizeReceiver(value) {
  const next = value.replace(/@/g, '')
  if (next.startsWith('hive:') || next.trim() === '') return next
  return 'hive:' + next.replace(/^:+/, '')
}
