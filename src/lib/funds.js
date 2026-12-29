/**
 * What a user can spend, and how a payment is funded.
 *
 * Contracts only see the Magi balance. Whatever is missing there is deposited
 * from the Hive wallet by the same transaction: Magi credits the deposit before
 * it runs the call. Should the call fail, the deposit stays on the user's Magi
 * account.
 *
 * Amounts are whole thousandths (1.234 HIVE = 1234), like on the chain.
 */
const GATEWAY = 'vsc.gateway'

export const DEFAULT_RC_LIMIT = 10000

export const toMilli = (amount) => {
  const milli = Math.round(parseFloat(String(amount ?? '').replace(',', '.')) * 1000)
  return Number.isFinite(milli) && milli > 0 ? milli : 0
}

export const formatMilli = (milli) => (milli / 1000).toFixed(3)

/** What a call may take from the user, summed up from its transfer.allow intents. */
export function costsOf(intents) {
  const costs = { hive: 0, hbd: 0, hbd_savings: 0 }
  for (const { type, args } of intents ?? []) {
    if (type === 'transfer.allow' && args?.token in costs) costs[args.token] += toMilli(args.limit)
  }
  return costs
}

/** Magi and Hive added up, in whole coins as the forms use them. Savings cannot be topped up. */
export const spendableOf = (funds) => ({
  hive: ((funds?.magi.hive ?? 0) + (funds?.l1.hive ?? 0)) / 1000,
  hbd: ((funds?.magi.hbd ?? 0) + (funds?.l1.hbd ?? 0)) / 1000,
  hbd_savings: (funds?.magi.hbd_savings ?? 0) / 1000,
})

/**
 * HBD on Magi doubles as RC. The part of the RC limit that the free allowance
 * no longer covers is locked during a call and cannot be paid with.
 */
const lockedForRc = ({ magi, rc }, rcLimit) => Math.max(0, rcLimit - Math.max(0, rc - magi.hbd))

/**
 * The deposits needed to pay `costs`. `missing` names the assets that even both
 * wallets together do not cover. `rcExtra` is the part of the HBD deposit that
 * is only there for RC.
 */
export function planTopUp(costs, funds, rcLimit = 0) {
  const deposit = { hive: 0, hbd: 0 }
  const missing = []
  let rcExtra = 0

  for (const asset of ['hive', 'hbd']) {
    const cost = costs[asset] ?? 0
    if (!cost) continue
    const short = Math.max(0, cost - funds.magi[asset])
    if (short > funds.l1[asset]) {
      missing.push(asset)
      continue
    }
    const locked = asset === 'hbd' ? lockedForRc(funds, rcLimit) : 0
    deposit[asset] = Math.min(funds.l1[asset], Math.max(0, cost + locked - funds.magi[asset]))
    if (asset === 'hbd') rcExtra = deposit.hbd - short
  }
  if ((costs.hbd_savings ?? 0) > funds.magi.hbd_savings) missing.push('hbd_savings')

  return { deposit, missing, rcExtra }
}

/** The Hive transfers that carry out a deposit plan, credited to the sender. */
export const depositOps = (account, deposit, symbols) =>
  [['hive', symbols.HIVE], ['hbd', symbols.HBD]]
    .filter(([asset]) => deposit[asset] > 0)
    .map(([asset, symbol]) => [
      'transfer',
      { from: account, to: GATEWAY, amount: `${formatMilli(deposit[asset])} ${symbol}`, memo: `to=${account}` },
    ])

/** The same operation aioha.vscCallContract signs, to be combined with others. */
export const callOp = (account, { netId, contractId, action, payload, rcLimit, intents }) => [
  'custom_json',
  {
    required_auths: [account],
    required_posting_auths: [],
    id: 'vsc.call',
    json: JSON.stringify({
      net_id: netId,
      contract_id: contractId,
      action,
      payload,
      rc_limit: rcLimit,
      intents,
    }),
  },
]

/** Magi files the result of an operation under the transaction id plus its position. */
export const outputIdOf = (txId, position) => (position ? `${txId}-${position}` : txId)
