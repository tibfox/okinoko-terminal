import { getAssetSymbolsFromCookie } from '../components/terminal/providers/NetworkTypeProvider.jsx'

/* Turns a raw L2 transaction into the few words the chain monitor shows. */

const firstOpData = (tx) => {
  const data = tx?.ops?.[0]?.data
  if (typeof data !== 'string') return data ?? null
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

export function operationLabel(tx) {
  const type = tx?.op_types?.[0]
  const isCall = typeof type === 'string' && type.toLowerCase() === 'call_contract'
  const label = (isCall && firstOpData(tx)?.action) || type || tx?.type || '—'
  return label === 'consensus_unstake' ? 'cons_unstake' : label
}

const isDeposit = (tx) => String(operationLabel(tx)).toLowerCase() === 'deposit'

export function accountLabel(tx) {
  const data = firstOpData(tx)
  return (isDeposit(tx) && (data?.account || data?.from)) || tx?.required_auths?.[0] || null
}

const assetName = (asset) => {
  if (!asset) return ''
  const symbols = getAssetSymbolsFromCookie()
  const key = String(asset).toLowerCase()
  if (key === 'hbd_savings' || key === 'tbd_savings') return symbols.sHBD
  if (key === 'hbd' || key === 'tbd') return symbols.HBD
  if (key === 'hive') return symbols.HIVE
  return key.toUpperCase()
}

const formatAmount = (value) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return String(value)
  return Number.isInteger(num) ? String(num) : num.toFixed(3)
}

const withAsset = (amount, asset) => `${formatAmount(amount)} ${assetName(asset)}`.trim()

export function amountLabel(tx) {
  const data = firstOpData(tx)
  if (!data) return ''
  if (data.amount != null) {
    // Deposits carry the amount in thousandths.
    const raw = Number(data.amount)
    return withAsset(isDeposit(tx) && Number.isFinite(raw) ? raw / 1000 : data.amount, data.asset)
  }
  const allowance = Object.values(data.intents ?? {}).find((intent) => intent?.type === 'transfer.allow')
  const { limit, token } = allowance?.args ?? allowance ?? {}
  return limit == null ? '' : withAsset(limit, token)
}

const ACTION_LABELS = {
  g_create: 'Create game',
  g_join: 'Join game',
  g_move: 'Move',
  g_swap: 'Opening move',
  g_resign: 'Resign',
  g_timeout: 'Claim timeout',
  join_lottery: 'Buy lottery tickets',
  e_create: 'Create escrow',
  e_decide: 'Decide escrow',
  project_create: 'Create DAO',
  project_join: 'Join DAO',
  project_leave: 'Leave DAO',
  project_funds: 'Add money to DAO',
  proposals_vote: 'Vote',
  proposal_create: 'Create proposal',
  proposal_tally: 'Count votes',
  proposal_execute: 'Run proposal',
  proposal_cancel: 'Cancel proposal',
}

/** "g_move" -> "Move", "create_lottery" -> "Create lottery" */
export const actionLabel = (action = '') => {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action]
  const words = action.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
