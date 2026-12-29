import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { findIssues } from '../src/lib/call/checks.js'
import { explainError } from '../src/lib/call/errors.js'
import { toAddress } from '../src/lib/call/fields.js'
import { assetShares, contractCall, formatWinners, lotteryMeta, metaActions, payouts, pollOptions, winnerShares } from '../src/lib/call/formats.js'
import { buildCall } from '../src/lib/call/payload.js'
import { rcLimitFor, simulationLimit } from '../src/lib/call/simulate.js'

const contract = (name) => JSON.parse(readFileSync(new URL(`../src/data/contracts/${name}.json`, import.meta.url)))
const fnOf = (file, name) => contract(file).functions.find((fn) => fn.name === name)
const RICH = { hive: 100, hbd: 100, hbd_savings: 100 }
const game = { parse: 'game', parameters: [] }

test('every text format survives a round trip', () => {
  const samples = [
    [pollOptions, 'Yes###https://a.b;No'],
    [payouts, 'hive:alice:1.000:HIVE;hive:bob:2.000:HBD'],
    [metaActions, 'update_threshold=60;update_owner=hive:bob'],
    [contractCall, 'vsc1x|swap|{"a":"b|c"}|HIVE=1.000,HBD=2.000'],
    [contractCall, 'vsc1x|swap|a|b'],
    [winnerShares, '60,30,10'],
    [lotteryMeta, 'https://a###https://b###text'],
    [assetShares, '(50#hive,60#hbd);(50#hive,40#hbd)'],
    [assetShares, '1.000#hive#fixed;2.000#hive#fixed'],
  ]
  for (const [format, text] of samples) assert.equal(format.format(format.parse(text)), text)
  for (const format of [pollOptions, payouts, metaActions, contractCall, winnerShares, assetShares]) {
    assert.equal(format.format(format.parse('')), '')
  }
})

test('winners are written with their mode', () => {
  assert.equal(
    formatWinners([
      { address: 'hive:a', prizes: [{ amount: '50', asset: 'hive' }, { amount: '1', asset: 'hbd', isFixed: true }] },
      { address: '', prizes: [{ amount: '1', asset: 'hive' }] },
      { address: 'hive:b', prizes: [{ amount: '50', asset: 'hive' }] },
    ]),
    'hive:a#(50.0#hive,1.000#hbd#fixed);hive:b#50.0#hive',
  )
})

test('accounts are understood however they are typed', () => {
  for (const typed of ['alice', '@alice', 'hive:alice', ' hive:@Alice ']) assert.equal(toAddress(typed), 'hive:alice')
  for (const typed of ['', '@', 'hive:', undefined]) assert.equal(toAddress(typed), '')
})

test('payments are signed with three decimals', () => {
  const pay = (value) => buildCall(fnOf('lottery', 'join_lottery'), { lotteryId: 3, Payment: value }).intents.map(({ args }) => args)
  assert.deepEqual(pay({ amount: '0.9', asset: 'HIVE' }), [{ limit: '0.900', token: 'hive' }])
  assert.deepEqual(pay({ hive: '1', hbd: '' }), [{ limit: '1.000', token: 'hive' }])
  assert.deepEqual(pay({ amount: '0', asset: 'HIVE' }), [])
})

test('game calls', () => {
  const call = (params) => buildCall(game, params)
  assert.deepEqual(
    call({ __gameAction: 'g_create', __gameCreateType: '2', __gameCreateName: 'Hi', __gameCreateBet: { amount: '1.5', asset: 'HBD' }, __gameFmpEnabled: true, __gameCreateFmp: '0.25' }),
    { action: 'g_create', payload: '2|Hi|0.250', intents: [{ type: 'transfer.allow', args: { limit: '1.500', token: 'hbd' } }] },
  )
  assert.equal(call({ __gameAction: 'g_join', __gameId: 7, __gameIntentAmount: 1, __gameIntentAsset: 'hive', __gameFmpEnabled: true, __gameFirstMovePurchase: 0.5 }).intents[0].args.limit, '1.500')
  assert.deepEqual(call({ __gameAction: 'g_join', __gameId: 7, __gameIntentAmount: 0, __gameIntentAsset: '' }).intents, [])
  assert.equal(call({ __gameAction: 'g_move', __gameId: 7, __gameCell: '1,2' }).payload, '7|1|2')
  assert.equal(call({ __gameAction: 'g_swap', __gameId: 7, __gameSwapOp: 'place', __gameSwapArgs: ['1', '2'] }).payload, '7|place|1|2')
  assert.equal(call({ __gameAction: 'g_resign', __gameId: 7 }).payload, '7')
})

test('a lottery without a donation leaves its columns out', () => {
  const fn = fnOf('lottery', 'create_lottery')
  const params = { name: 'L', deadlineHours: '24', burnPercent: '5', winnerShares: '100', ticketPrice: '1.000' }
  assert.equal(buildCall(fn, params).payload, 'L|24|5|100|1.000')
  assert.equal(buildCall(fn, { ...params, donationAccount: 'hive:a', donationPercent: '10' }).payload, 'L|24|5|100|1.000|hive:a|10')
})

test('issues name what is missing', () => {
  const lottery = fnOf('lottery', 'create_lottery')
  const complete = { name: 'L', deadlineHours: '24', burnPercent: '5', winnerShares: '100', ticketPrice: '1.000' }
  assert.deepEqual(findIssues(lottery, complete, RICH), [])
  assert.match(findIssues(lottery, { ...complete, winnerShares: '60' }, RICH)[0], /100%.*60%/)
  assert.match(findIssues(lottery, { ...complete, donationPercent: '10' }, RICH)[0], /both an account/)
  assert.match(findIssues(lottery, { ...complete, burnPercent: '1' }, RICH)[0], /between 5 and 75/)
  assert.deepEqual(findIssues(lottery, { ...complete, name: '' }, RICH), ['"Lottery Name" is missing.'])

  const join = fnOf('lottery', 'join_lottery')
  const pay = (amount) => ({ lotteryId: 3, Payment: { amount, asset: 'HIVE' } })
  assert.deepEqual(findIssues(join, pay('1'), RICH, { ticketPrice: 1 }), [])
  assert.match(findIssues(join, pay('0.5'), RICH, { ticketPrice: 1 })[0], /One ticket costs 1.000/)
  assert.match(findIssues(join, pay('5'), { hive: 3 }, { ticketPrice: 1 })[0], /You need 2.000 HIVE more. You have 3.000./)
})

test('a free proposal can be sent', () => {
  const fn = fnOf('dao', 'proposal_create')
  const params = { projectId: 1, title: 'T', vscIntent: { amount: '0.000', asset: 'HIVE' }, 'Proposal cost': { amount: '0.000', asset: 'HIVE' } }
  assert.deepEqual(findIssues(fn, params, { hive: 0 }), [])
})

test('games check the balance and the cell', () => {
  const bet = { __gameAction: 'g_create', __gameCreateType: '1', __gameCreateBet: { amount: '5', asset: 'HIVE' } }
  assert.deepEqual(findIssues(game, bet, RICH), [])
  assert.match(findIssues(game, bet, { hive: 1 })[0], /You need 4.000 HIVE more/)
  assert.deepEqual(findIssues(game, { __gameAction: 'g_move', __gameId: 1 }, RICH), ['Choose a cell first.'])
})

test('errors from the chain become plain sentences', () => {
  assert.equal(explainError('msg: not your turn\nfile: :65348:65348'), 'It is not your turn yet.')
  assert.match(explainError('minimum RC requirement is not met. RCs available: 0'), /RC.*refills/)
  assert.match(explainError({ err_msg: 'insufficient balance' }), /not enough money on Magi/)
  assert.equal(explainError('msg: escrow 12 not found\nfile: :1:2'), 'Escrow #12 does not exist.')
  assert.equal(explainError({ error: 'Request was canceled by the user.' }), 'You cancelled the signature. Nothing was sent.')
  assert.equal(explainError('msg: something new\nfile: :1:1'), 'Something new.')
  assert.equal(explainError(null), 'Something went wrong. Please try again.')
})

test('the RC limit follows the simulation', () => {
  assert.equal(rcLimitFor(133), 500)
  assert.equal(rcLimitFor(2000), 3000)
  assert.equal(rcLimitFor(90000), 100000)
  assert.equal(simulationLimit(17741, 2000), 15741)
  assert.equal(simulationLimit(500, 2000), 1)
})
