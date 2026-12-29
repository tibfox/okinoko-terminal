/**
 * DAOs and proposals from the indexer's rows, by the rules of the contract
 * (TallyProposal and ExecuteProposal in tibfox/okinoko_dao). Pure, see test/dao.test.js.
 */
import { isTrue } from '../call/fields.js'

const HOUR_MS = 3_600_000

/** The "yes" of the default [no, yes] ballot: the only answer that lets a proposal act. */
export const APPROVE = 1

const number = (value) => Number(value) || 0
const round = (value) => Math.round(value * 1000) / 1000
export const assetKey = (asset) => String(asset || 'hive').toLowerCase()

/** Events cannot contain ":", so an address arrives as "hive-alice". */
const restoreAddress = (text) => String(text ?? '').replace(/^(hive|did)-/, '$1:')

/** For the same reason links arrive as "https-//". Only real links are returned. */
export function restoreUrl(text) {
  const url = String(text ?? '').replace(/^(https?)-\/\//, '$1://')
  return /^https?:\/\//.test(url) ? url : null
}

/** The indexer's times are UTC without saying so. */
const toTime = (timestamp) => (timestamp ? new Date(/Z|[+-]\d\d:\d\d$/.test(timestamp) ? timestamp : `${timestamp}Z`).getTime() : null)

/** Settings a proposal can change later, by the name the contract reports them with. */
const CHANGEABLE = {
  owner: ['owner', restoreAddress],
  threshold: ['threshold', number],
  quorum: ['quorum', number],
  proposalDuration: ['proposalDuration', number],
  executionDelay: ['executionDelay', number],
  leaveCooldown: ['leaveCooldown', number],
  proposalCost: ['proposalCost', number],
  proposalCreatorRestriction: ['membersOnly', isTrue],
  paused: ['isPaused', isTrue],
  whitelistOnly: ['isWhitelistOnly', isTrue],
  url: ['url', restoreUrl],
}

const groupBy = (rows, key) => {
  const groups = new Map()
  for (const row of rows ?? []) groups.set(Number(row[key]), [...(groups.get(Number(row[key])) ?? []), row])
  return (id) => groups.get(Number(id)) ?? []
}

function buildProposal(row, { votes, created }) {
  const start = toTime(created?.indexer_ts)
  return {
    id: Number(row.proposal_id),
    daoId: Number(row.project_id),
    name: row.name || `Proposal #${row.proposal_id}`,
    description: row.description,
    metadata: row.metadata,
    url: restoreUrl(row.url),
    creator: row.created_by,
    isPoll: isTrue(row.is_poll),
    options: String(row.options || 'no;yes').split(';').map((entry) => {
      const [text, url] = entry.split(':')
      return { text, url: restoreUrl(url) }
    }),
    payouts: parsePayouts(row.payouts),
    changes: String(row.outcome_meta || '').split(';').filter(Boolean).map((entry) => {
      const [key, ...value] = entry.split('=')
      return { key, value: restoreAddress(value.join('=')) }
    }),
    state: String(row.state || 'active').toLowerCase(),
    createdAt: start,
    endsAt: start && start + number(row.duration_hours) * HOUR_MS,
    votes: votes.map(({ voter, weight, choices }) => ({
      voter,
      weight: number(weight),
      choices: String(choices ?? '').split(/[;,]/).filter((choice) => choice !== '').map(Number),
    })),
  }
}

/** "hive:alice:0.200000:hbd"; old rows have no asset. */
const parsePayouts = (text) =>
  String(text || '').split(';').filter(Boolean).map((entry) => {
    const parts = entry.split(':')
    const asset = Number.isNaN(Number(parts.at(-1))) ? parts.pop() : null
    return { amount: number(parts.pop()), receiver: parts.join(':'), asset }
  })

/** Every DAO of the contract with its members, money and proposals. `me` is a hive: address or null. */
export function buildDaos(data, me) {
  if (!data) return []
  const membersOf = groupBy(data.members, 'project_id')
  const stakesOf = groupBy(data.stakes, 'project_id')
  const moneyOf = groupBy(data.treasury, 'project_id')
  const changesOf = groupBy(data.changes, 'project_id')
  const proposalsOf = groupBy(data.proposals, 'project_id')
  const votesOf = groupBy(data.votes, 'proposal_id')
  const createdOf = groupBy(data.proposalsCreated, 'proposal_id')

  return data.projects.map((row) => {
    const id = Number(row.project_id)
    const dao = {
      id,
      name: row.name || `DAO #${id}`,
      description: row.description,
      url: restoreUrl(row.url),
      creator: row.created_by,
      owner: row.created_by,
      asset: assetKey(row.funds_asset),
      isStakeWeighted: String(row.voting_system) === '1',
      stakeMin: number(row.stake_min_amount),
      threshold: number(row.threshold_percent),
      quorum: number(row.quorum_percent),
      proposalDuration: number(row.proposal_duration_hours),
      executionDelay: number(row.execution_delay_hours),
      leaveCooldown: number(row.leave_cooldown_hours),
      proposalCost: number(row.proposal_cost),
      membersOnly: row.proposals_members_only !== false,
      isPaused: false,
      isWhitelistOnly: false,
    }
    // The rows above are from the day the DAO was created.
    for (const { field, new_value: value } of changesOf(id)) {
      const [key, read] = CHANGEABLE[field] ?? []
      if (key) dao[key] = read(value)
    }

    const stakes = new Map(stakesOf(id).map(({ account, stake_amount: amount }) => [account, number(amount)]))
    const known = new Map(membersOf(id).map(({ member, active }) => [member, isTrue(active)]))
    // Founding a DAO makes a member without a "joined" event.
    if (!known.has(row.created_by)) known.set(row.created_by, true)
    const members = [...known].filter(([, isActive]) => isActive).map(([account]) => ({ account, stake: stakes.get(account) ?? 0 }))

    const treasury = {}
    for (const { amount, asset, direction, stake_related: isStake } of moneyOf(id)) {
      // Stakes belong to the members, not to the DAO.
      if (isTrue(isStake)) continue
      const key = assetKey(asset)
      treasury[key] = round((treasury[key] ?? 0) + (direction === 'out' ? -1 : 1) * number(amount))
    }

    const rowsById = groupBy(proposalsOf(id), 'proposal_id')
    const ids = [...new Set(proposalsOf(id).map((proposal) => Number(proposal.proposal_id)))].sort((a, b) => b - a)
    return {
      ...dao,
      members,
      totalStake: round(members.reduce((sum, { stake }) => sum + stake, 0)),
      treasury,
      proposals: ids.map((proposalId) => buildProposal(rowsById(proposalId)[0], {
        votes: votesOf(proposalId),
        created: createdOf(proposalId)[0],
      })),
      isMember: members.some(({ account }) => account === me),
      isOwner: dao.owner === me,
    }
  })
}

/**
 * How the vote stands. The threshold counts against everybody who may vote, not
 * against the votes cast. Joining later changes the numbers a little, because
 * the contract uses those of the day the proposal was made.
 */
export function tally(proposal, dao) {
  const weights = proposal.options.map((_, option) =>
    round(proposal.votes.reduce((sum, { weight, choices }) => sum + (choices.includes(option) ? weight : 0), 0)),
  )
  const electorate = dao.isStakeWeighted ? dao.totalStake : dao.members.length
  const percents = weights.map((weight) => (electorate > 0 ? (weight / electorate) * 100 : 0))
  // The first of equals wins, so an even split means "no".
  const top = Math.max(0, ...weights)
  const leader = top > 0 ? weights.indexOf(top) : null
  const votersNeeded = Math.ceil((dao.members.length * dao.quorum) / 100)
  const hasQuorum = leader !== null && proposal.votes.length >= votersNeeded
  const hasThreshold = leader !== null && percents[leader] >= dao.threshold
  return {
    weights, percents, leader, votersNeeded, hasQuorum, hasThreshold,
    voters: proposal.votes.length,
    passes: hasQuorum && hasThreshold && (proposal.isPoll || leader === APPROVE),
  }
}

/** Where a proposal is on its way: voting, ended, delayed, ready, or its final state. */
export function phaseOf(proposal, dao, now = Date.now()) {
  if (proposal.state === 'active') return now < proposal.endsAt ? 'voting' : 'ended'
  if (proposal.state !== 'passed') return proposal.state
  return now < proposal.endsAt + dao.executionDelay * HOUR_MS ? 'delayed' : 'ready'
}

export const PHASE_LABELS = {
  voting: 'Voting',
  ended: 'Waiting for the count',
  delayed: 'Passed, waiting',
  ready: 'Passed, ready to run',
  executed: 'Done',
  closed: 'Poll closed',
  failed: 'Rejected',
  cancelled: 'Cancelled',
}

export const isOpen = (phase) => ['voting', 'ended', 'delayed', 'ready'].includes(phase)
