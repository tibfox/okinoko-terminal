/** The Hive operations behind deposit, withdraw and consensus stake. Amounts like '1.000'. */
import { depositOps, planTopUp, toMilli } from './funds.js'

const magiOp = (id, account, network, fields) => [
  'custom_json',
  {
    required_auths: [account],
    required_posting_auths: [],
    id,
    json: JSON.stringify({ net_id: network.vscNetworkId, from: `hive:${account}`, ...fields }),
  },
]

/** asset is 'hive' or 'hbd', whatever the network calls them. */
export const depositOp = (account, network, { amount, asset, receiver = account }) => [
  'transfer',
  {
    from: account,
    to: 'vsc.gateway',
    amount: `${amount} ${asset === 'hbd' ? network.hiveSymbols.HBD : network.hiveSymbols.HIVE}`,
    memo: `to=${receiver}`,
  },
]

export const withdrawOp = (account, network, { amount, asset, receiver = account }) =>
  magiOp('vsc.withdraw', account, network, { to: `hive:${receiver}`, asset, amount })

/** A stake may be more than what is on Magi: the rest is deposited first. */
export function stakeOps(account, network, { amount, funds }) {
  if (!funds) throw new Error('Your balance could not be loaded. Please try again.')
  const { deposit, missing } = planTopUp({ hive: toMilli(amount) }, funds)
  if (missing.length) throw new Error(`You do not have ${amount} HIVE on Magi and Hive together.`)
  return [
    ...depositOps(account, deposit, network.hiveSymbols),
    magiOp('vsc.consensus_stake', account, network, { to: `hive:${account}`, amount, asset: 'hive', memo: '' }),
  ]
}

export const unstakeOp = (account, network, { amount }) =>
  magiOp('vsc.consensus_unstake', account, network, { to: `hive:${account}`, amount, asset: 'hive', memo: '' })
