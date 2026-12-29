/** An account for display: people without the "hive:" prefix, contracts cut in the middle. */
export function shortAccount(account = '') {
  if (account.startsWith('hive:')) return account.slice(5)
  if (account.startsWith('contract:') && account.length > 22) {
    return `${account.slice(9, 17)}…${account.slice(-5)}`
  }
  return account
}
