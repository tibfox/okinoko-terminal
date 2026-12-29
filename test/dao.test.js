import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { findIssues } from '../src/lib/call/checks.js'
import { buildCall } from '../src/lib/call/payload.js'
import { addFunds, joinDao, vote } from '../src/lib/dao/calls.js'
import { buildDaos, isOpen, phaseOf, restoreUrl, tally } from '../src/lib/dao/model.js'

const A = 'hive:alice'
const B = 'hive:bob'
const HOUR = 3_600_000

// As the testnet indexer returned it on 2026-12-29, shortened.
const rows = (changes = {}) => ({
  projects: [{
    project_id: 0, name: 'Test', url: 'https-//okinoko.io', created_by: A, funds_asset: 'hbd', voting_system: '0',
    threshold_percent: 50.01, quorum_percent: 50.01, proposal_duration_hours: 1, execution_delay_hours: 2,
    leave_cooldown_hours: 1, proposal_cost: 0, stake_min_amount: 0.1, proposals_members_only: true,
  }],
  changes: [],
  members: [{ project_id: 0, member: B, active: true }],
  stakes: [{ project_id: 0, account: A, stake_amount: 0.1 }, { project_id: 0, account: B, stake_amount: 0.3 }],
  treasury: [
    { project_id: 0, amount: 0.1, asset: 'hbd', direction: 'in', stake_related: true },
    { project_id: 0, amount: 0.9, asset: 'hbd', direction: 'in', stake_related: false },
    { project_id: 0, amount: 0.2, asset: 'hbd', direction: 'out', stake_related: false },
  ],
  proposals: [1, 2].map((member) => ({
    member, proposal_id: 0, project_id: 0, name: 'Pay', options: 'no;yes', payouts: 'hive:alice:0.200000:hbd',
    outcome_meta: 'update_owner=hive-bob', duration_hours: 1, is_poll: false, created_by: A, state: 'active',
  })),
  proposalsCreated: [{ proposal_id: 0, indexer_ts: '2026-12-29T10:00:00' }],
  votes: [{ proposal_id: 0, voter: A, weight: 1, choices: '1' }, { proposal_id: 0, voter: B, weight: 1, choices: '0' }],
  ...changes,
})
const daoOf = (changes, me = A) => buildDaos(rows(changes), me)[0]

test('members, money and links are read correctly', () => {
  const dao = daoOf()
  assert.deepEqual(dao.members.map(({ account }) => account).sort(), [A, B])
  assert.deepEqual(dao.treasury, { hbd: 0.7 })
  assert.equal(dao.totalStake, 0.4)
  assert.equal(dao.url, 'https://okinoko.io')
  assert.ok(dao.isMember && dao.isOwner)
  assert.equal(daoOf({}, 'hive:eve').isMember, false)
  assert.equal(restoreUrl('javascript:alert(1)'), null)
})

test('a proposal is listed once, with its outcome', () => {
  const { proposals } = daoOf()
  assert.equal(proposals.length, 1)
  assert.deepEqual(proposals[0].payouts, [{ receiver: A, amount: 0.2, asset: 'hbd' }])
  assert.deepEqual(proposals[0].changes, [{ key: 'update_owner', value: B }])
  assert.equal(proposals[0].endsAt, Date.UTC(2026, 11, 29, 11))
})

test('later changes replace the settings of the first day', () => {
  const dao = daoOf({ changes: [
    { project_id: 0, field: 'threshold', new_value: '60' },
    { project_id: 0, field: 'owner', new_value: 'hive-bob' },
    { project_id: 0, field: 'paused', new_value: 'true' },
  ] })
  assert.equal(dao.threshold, 60)
  assert.equal(dao.owner, B)
  assert.equal(dao.creator, A)
  assert.ok(dao.isPaused)
})

test('someone who left is no member any more, the creator included', () => {
  assert.deepEqual(daoOf({ members: [{ project_id: 0, member: A, active: false }, { project_id: 0, member: B, active: true }] }).members.map((m) => m.account), [B])
})

test('a "no" does not count as a "yes", and an even split fails', () => {
  const dao = daoOf()
  const result = tally(dao.proposals[0], dao)
  assert.deepEqual(result.percents, [50, 50])
  assert.equal(result.leader, 0)
  assert.equal(result.votersNeeded, 2)
  assert.ok(result.hasQuorum)
  assert.equal(result.passes, false)
})

test('it passes when enough of all members agree', () => {
  const both = daoOf({ votes: [A, B].map((voter) => ({ proposal_id: 0, voter, weight: 1, choices: '1' })) })
  assert.ok(tally(both.proposals[0], both).passes)
  // One of two is all votes cast, but not enough members.
  const one = daoOf({ votes: [{ proposal_id: 0, voter: A, weight: 1, choices: '1' }] })
  assert.equal(tally(one.proposals[0], one).passes, false)
})

test('with stake-weighted voting the stake counts', () => {
  const votes = [{ proposal_id: 0, voter: B, weight: 0.3, choices: '1' }]
  const dao = daoOf({ votes, projects: [{ ...rows().projects[0], voting_system: '1', quorum_percent: 50 }] })
  const result = tally(dao.proposals[0], dao)
  assert.equal(Math.round(result.percents[1]), 75)
  assert.ok(result.passes)
})

test('the way of a proposal', () => {
  const dao = daoOf()
  const [proposal] = dao.proposals
  const at = (state, hours) => phaseOf({ ...proposal, state }, dao, proposal.createdAt + hours * HOUR)
  assert.equal(at('active', 0.5), 'voting')
  assert.equal(at('active', 1.5), 'ended')
  assert.equal(at('passed', 1.5), 'delayed')
  assert.equal(at('passed', 3.5), 'ready')
  assert.equal(at('failed', 9), 'failed')
  assert.ok(isOpen('ready') && !isOpen('executed'))
})

test('joining for free sends no money', () => {
  assert.deepEqual(joinDao({ id: 3, stakeMin: 0, asset: 'hive' }), { action: 'project_join', payload: '3', intents: [] })
  assert.deepEqual(joinDao({ id: 3, stakeMin: 0.1, asset: 'hbd' }).intents[0].args, { limit: '0.100', token: 'hbd' })
  assert.equal(vote({ id: 4 }, 1).payload, '4|1')
  assert.equal(addFunds({ id: 1 }, { amount: '2', asset: 'HIVE', toStake: true }).payload, '1|true')
})

const contract = JSON.parse(readFileSync(new URL('../src/data/contracts/dao.json', import.meta.url)))
const fnOf = (name) => contract.functions.find((fn) => fn.name === name)
const RICH = { hive: 100, hbd: 100, hbd_savings: 0 }

test('a new DAO is written in the order of the contract', () => {
  // decodeCreateProjectArgs: 0 name, 1 description, 2 voting, 3 threshold, 4 quorum, 5 duration, 6 delay, 7 cooldown,
  // 8 cost, 9 stake, 10-12 NFT, 13 metadata, 14 restriction, 15 NFT payload, 16 url
  const params = { name: 'My | DAO', description: 'd', votingSystem: false, threshold: 51, quorum: 52, proposalDuration: '24', stakeMin: '0.1', metadata: 'm', creatorRestriction: false, url: 'https://a.b' }
  assert.equal(buildCall(fnOf('project_create'), params).payload, 'My / DAO|d|0|51|52|24||||0.1||||m|1||https://a.b')
  assert.match(buildCall(fnOf('project_create'), { ...params, creatorRestriction: true, votingSystem: true }).payload, /\|1\|51.*\|m\|0\|\|/)
})

test('in a proposal the contract call comes last', () => {
  const params = { projectId: 0, title: 'T', forcePoll: false, payouts: 'hive:a:1.000:HBD', meta: 'toggle_pause=1', metadata: 'm', url: 'https://a.b', icc: 'vsc1x|swap|{}|HIVE=1.000' }
  assert.equal(
    buildCall(fnOf('proposal_create'), params).payload,
    '0|T||||false|hive:a:1.000:HBD|toggle_pause=1|m|https://a.b|vsc1x|swap|{}|HIVE=1.000',
  )
})

test('the money of a new DAO has to make sense', () => {
  const issues = (params) => findIssues(fnOf('project_create'), { name: 'D', ...params }, RICH)
  assert.deepEqual(issues({}), [])
  assert.match(issues({ votingSystem: true })[0], /needs a minimum stake/)
  assert.match(issues({ stakeMin: '1' })[0], /must cover/)
  assert.deepEqual(issues({ stakeMin: '1', 'Initial deposit (stake + treasury)': { amount: '2', asset: 'HBD' }, vscIntent: { amount: '2', asset: 'HBD' } }), [])
  assert.match(issues({ url: 'http://a.b' })[0], /https/)
})
