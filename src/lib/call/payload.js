/** Turns what was entered for a function into the call that gets signed. */
import { findParam, isBlank, isTrue, mandatoryDefault, readParam, toNumber } from './fields.js'
import { formatWinners } from './formats.js'

/** The node counts digits instead of reading the number: "0.9" would be 0.009. So there are always three decimals. */
const allow = (token, amount) => ({ type: 'transfer.allow', args: { limit: amount, token: token.toLowerCase() } })

/** { hive: '1.000', hbd: '2.000' }: one payment in several assets. */
export const isMultiAsset = (value) => Boolean(value) && typeof value === 'object' && ('hive' in value || 'hbd' in value)

function intentsOf(fn, params) {
  return (fn.parameters ?? [])
    .filter((p) => p.type === 'vscIntent')
    .flatMap((p) => {
      const value = params?.[p.name]
      if (!value || typeof value !== 'object') return []
      const amounts = isMultiAsset(value)
        ? Object.entries(value).filter(([asset]) => asset === 'hive' || asset === 'hbd')
        : [[value.asset ?? '', value.amount]]
      return amounts.filter(([asset, amount]) => asset && toNumber(amount) > 0)
        .map(([asset, amount]) => allow(asset, toNumber(amount).toFixed(3)))
    })
}

function gameCall(params) {
  const action = params?.__gameAction
  const id = params?.__gameId
  const amount = (value) => toNumber(value).toFixed(3)

  switch (action) {
    case 'g_create': {
      const bet = params.__gameCreateBet
      const firstMove = params.__gameFmpEnabled && Number.isFinite(toNumber(params.__gameCreateFmp))
      return {
        action,
        payload: `${params.__gameCreateType || ''}|${params.__gameCreateName || ''}|${firstMove ? amount(params.__gameCreateFmp) : ''}`,
        intents: toNumber(bet?.amount) > 0 ? [allow(bet.asset, amount(bet.amount))] : [],
      }
    }
    case 'g_join': {
      const firstMove = params.__gameFmpEnabled ? toNumber(params.__gameFirstMovePurchase) || 0 : 0
      const total = (toNumber(params.__gameIntentAmount) || 0) + firstMove
      return { action, payload: `${id}`, intents: total > 0 ? [allow(params.__gameIntentAsset, amount(total))] : [] }
    }
    case 'g_move':
      return { action, payload: `${id}|${(params.__gameCell || '').replace(',', '|')}`, intents: [] }
    case 'g_swap':
      return {
        action,
        payload: [id, params.__gameSwapOp || '', ...[params.__gameSwapArgs].flat().filter(Boolean)].join('|'),
        intents: [],
      }
    default:
      return { action, payload: `${id}`, intents: [] }
  }
}

function csvValue(p, params) {
  const entered = readParam(params, p)
  const value = isBlank(entered) ? mandatoryDefault(p) : entered
  if (p.payloadName === 'winners') return formatWinners(value)
  if (p.type === 'bool') return isTrue(value) ? String(p.boolTrue ?? 'true') : String(p.boolFalse ?? 'false')
  return String(value ?? '')
}

/** A "|" in a text would move everything behind it. Only the contract call at the end may have some. */
const withoutPipes = (fn, p, value) => (fn.delimiter === '|' && p.type !== 'icc' ? value.replace(/\|/g, '/') : value)

function csvPayload(fn, params) {
  let parameters = fn.parameters.filter((p) => p.type !== 'vscIntent')
  if (fn.name === 'create_lottery') {
    const donation = [findParam(fn, 'donationAccount'), findParam(fn, 'donationPercent')]
    const [account, percent] = donation.map((p) => readParam(params, p))
    // Without a donation the contract does not expect its two columns.
    if (isBlank(account) && !(toNumber(percent) > 0)) parameters = parameters.filter((p) => !donation.includes(p))
  }
  const columns = parameters.map((p) => ({ p, value: withoutPipes(fn, p, csvValue(p, params)) }))
  // Optional columns may be left out at the end, but not in between.
  while (columns.length && !columns.at(-1).p.mandatory && columns.at(-1).value === '') columns.pop()
  const delimiter = fn.delimiter ?? ','
  return columns
    .map(({ p, value }) => (fn.excludeKeys ? value : `${p.payloadName || p.name}${fn.keyDelimiter ?? ':'}${value}`))
    .join(delimiter)
}

function rawPayload(fn, params) {
  const p = fn.parameters?.find(({ type }) => type !== 'vscIntent')
  return p ? String(params?.[p.name] ?? mandatoryDefault(p)) : ''
}

function jsonPayload(fn, params) {
  const result = {}
  for (const p of fn.parameters ?? []) {
    if (p.type === 'vscIntent') continue
    const entered = params?.[p.name]
    let value = isBlank(entered) ? mandatoryDefault(p) : entered
    if (p.asString) value = String(value ?? '')
    else if (p.type === 'number') value = Number(value) || 0
    else if (p.type === 'bool') value = isTrue(value)

    const path = (p.payloadName || p.name).split('.')
    const last = path.pop()
    let target = result
    for (const key of path) target = target[key] ??= {}
    target[last] = value
  }
  return JSON.stringify(result)
}

/** { action, payload, intents } of a call, ready to simulate or sign. */
export function buildCall(fn, params) {
  if (fn.parse === 'game') return gameCall(params)
  const format = { csv: csvPayload, raw: rawPayload }[fn.parse] ?? jsonPayload
  return { action: fn.name, payload: format(fn, params), intents: intentsOf(fn, params) }
}
