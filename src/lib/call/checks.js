/** What still has to be fixed before a call can be sent, in the user's words. */
import { findParam, isBlank, isTrue, mandatoryDefault, readParam, toNumber } from './fields.js'
import { assetShares, pollOptions, winnerShares } from './formats.js'
import { isMultiAsset } from './payload.js'

const inLimits = (value, p) => (p?.min === undefined || value >= p.min) && (p?.max === undefined || value <= p.max)
const coins = (amount) => Number(amount || 0).toFixed(3)
const symbolOf = (asset) => (String(asset).toLowerCase() === 'hbd_savings' ? 'sHBD' : String(asset).toUpperCase())

function shortOf(asset, amount, spendable) {
  const have = spendable[String(asset).toLowerCase()] ?? 0
  return amount > have ? [`You need ${coins(amount - have)} ${symbolOf(asset)} more. You have ${coins(have)}.`] : []
}

function paymentIssues(p, value, spendable) {
  // Set by the DAO, not by the user, and may be free.
  if (p.readOnly) return isBlank(value?.amount) ? [] : shortOf(value.asset, toNumber(value.amount), spendable)
  const entries = isMultiAsset(value)
    ? Object.entries(value).filter(([, amount]) => !isBlank(amount))
    : isBlank(value?.amount) ? [] : [[value.asset, value.amount]]

  if (!entries.length) return p.mandatory ? ['Enter an amount.'] : []
  return entries.flatMap(([asset, raw]) => {
    const amount = toNumber(raw)
    if (!(amount > 0)) return ['The amount must be more than 0.']
    return shortOf(asset, amount, spendable)
  })
}

function gameIssues(params, spendable) {
  const action = params?.__gameAction
  if (!action) return ['Choose a game first.']
  if (action !== 'g_create' && isBlank(params.__gameId)) return ['Choose a game first.']

  switch (action) {
    case 'g_create': {
      if (!params.__gameCreateType) return ['Choose a game type first.']
      if (params.__gameFmpEnabled && !(toNumber(params.__gameCreateFmp || 0) >= 0)) return ['Enter a price for the first move.']
      const bet = params.__gameCreateBet
      return toNumber(bet?.amount) > 0 ? shortOf(bet.asset, toNumber(bet.amount), spendable) : []
    }
    case 'g_join': {
      const total =
        (toNumber(params.__gameIntentAmount) || 0) +
        (params.__gameFmpEnabled ? toNumber(params.__gameFirstMovePurchase) || 0 : 0)
      return total > 0 ? shortOf(params.__gameIntentAsset, total, spendable) : []
    }
    case 'g_move':
      return params.__gameCell ? [] : ['Choose a cell first.']
    case 'g_swap': {
      const args = [params.__gameSwapArgs].flat().filter(Boolean)
      return params.__gameSwapOp && args.length ? [] : ['Finish the opening first.']
    }
    default:
      return []
  }
}

/** The rules of the DAO contract that the single fields do not cover. */
function daoIssues(fn, params) {
  const value = (name) => readParam(params, findParam(fn, name))
  const isBadLink = (link) => !isBlank(link) && !/^https:\/\/\S+$/.test(link)
  const issues = isBadLink(value('url')) ? ['The link must start with https://'] : []

  if (fn.name === 'project_create') {
    const stake = toNumber(value('stakeMin')) || 0
    const deposit = toNumber(value('vscIntent')?.amount) || 0
    if (isTrue(value('votingSystem')) && stake <= 0) issues.push('Stake-weighted voting needs a minimum stake.')
    if (stake > 0 && deposit < stake) issues.push(`Your initial deposit must cover the minimum stake of ${coins(stake)}.`)
    if (stake <= 0 && deposit > 0) issues.push('A deposit is only taken with a minimum stake. Set one, or leave the deposit empty.')
  }
  if (fn.name === 'proposal_create' && pollOptions.parse(value('options')).some(({ url }) => isBadLink(url))) {
    issues.push('The links of the answers must start with https://')
  }
  return issues
}

function lotteryIssues(fn, params, ticketPrice) {
  if (fn.name === 'join_lottery') {
    const amount = toNumber(params?.[fn.parameters.find((p) => p.type === 'vscIntent')?.name]?.amount)
    if (!ticketPrice) return ['Choose an active lottery.']
    return amount > 0 && amount < ticketPrice ? [`One ticket costs ${coins(ticketPrice)} HIVE.`] : []
  }
  if (fn.name !== 'create_lottery') return []

  const issues = []
  const value = (name) => readParam(params, findParam(fn, name))
  const total = winnerShares.parse(value('winnerShares')).reduce((sum, share) => sum + share, 0)
  if (total !== 100) issues.push(`The winner shares must add up to 100%. They are at ${total}%.`)

  const hasAccount = !isBlank(String(value('donationAccount') ?? '').replace(/^hive:/, ''))
  const hasPercent = toNumber(value('donationPercent')) > 0
  if (hasAccount !== hasPercent) issues.push('A donation needs both an account and a percentage.')

  for (const name of ['burnPercent', 'donationPercent']) {
    const p = findParam(fn, name)
    if (!isBlank(value(name)) && !inLimits(toNumber(value(name)), p)) {
      issues.push(`${p.name} must be between ${p.min ?? 0} and ${p.max ?? 100}.`)
    }
  }
  return issues
}

/**
 * @param {object} spendable whole coins per asset, from useAccountBalances()
 * @param {number|null} ticketPrice price of the chosen lottery's ticket
 * @returns {string[]} empty when the call is ready
 */
export function findIssues(fn, params, spendable, { ticketPrice = null } = {}) {
  if (!fn) return ['Choose a function first.']
  if (fn.parse === 'game') return gameIssues(params, spendable)

  const issues = (fn.parameters ?? []).flatMap((p) => {
    if (p.type === 'vscIntent') return paymentIssues(p, params?.[p.name], spendable)
    if (!p.mandatory) return []
    const value = readParam(params, p)
    const isMissing = p.type === 'bool' ? isBlank(value) && isBlank(mandatoryDefault(p)) : isBlank(value) || value === 'hive:'
    return isMissing || (Array.isArray(value) && !value.length) ? [`"${p.name}" is missing.`] : []
  })

  const shares = findParam(fn, 'assetShares')
  if (shares && !assetShares.isValid(assetShares.parse(readParam(params, shares)))) {
    issues.push('The asset shares must add up to 100% per asset.')
  }
  if (isTrue(readParam(params, findParam(fn, 'forcePoll')))) {
    const options = pollOptions.parse(readParam(params, findParam(fn, 'options')))
    if (options.length === 1) issues.push('A poll needs at least 2 answers.')
    if (pollOptions.hasDuplicates(options)) issues.push('The poll answers must be different.')
  }
  return [...new Set([...issues, ...daoIssues(fn, params), ...lotteryIssues(fn, params, ticketPrice)])]
}
