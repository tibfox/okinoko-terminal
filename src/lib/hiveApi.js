const TIMEOUT_MS = 8000

/** Liquid balances in the Hive wallet as decimal strings, e.g. { hive: '1.234', hbd: '0.000' }. */
export async function fetchHiveBalances(hiveApi, account) {
  const response = await fetch(hiveApi, {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'condenser_api.get_accounts',
      params: [[account]],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const { result } = await response.json()
  const found = result?.[0]
  if (!found) throw new Error(`Hive account ${account} not found`)
  return { hive: found.balance.split(' ')[0], hbd: found.hbd_balance.split(' ')[0] }
}
