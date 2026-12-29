const TIMEOUT_MS = 5000

// The node that answered last is asked first next time.
let preferred = 0

/** Calls the Hive API. When a node does not answer, the next one is tried. */
export async function callHive(nodes, method, params) {
  let lastError
  for (let attempt = 0; attempt < nodes.length; attempt += 1) {
    const index = (preferred + attempt) % nodes.length
    try {
      const response = await fetch(nodes[index], {
        method: 'POST',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const { result, error } = await response.json()
      if (error || result === undefined) throw new Error(error?.message ?? 'Empty answer')
      preferred = index
      return result
    } catch (error) {
      lastError = error
    }
  }
  throw lastError ?? new Error('No Hive node configured')
}

/** Liquid balances in the Hive wallet as decimal strings, e.g. { hive: '1.234', hbd: '0.000' }. */
export async function fetchHiveBalances(nodes, account) {
  const [found] = await callHive(nodes, 'condenser_api.get_accounts', [[account]])
  if (!found) throw new Error(`Hive account ${account} not found`)
  return { hive: found.balance.split(' ')[0], hbd: found.hbd_balance.split(' ')[0] }
}
