import test from 'node:test'
import assert from 'node:assert/strict'
import { callOp, costsOf, depositOps, outputIdOf, planTopUp, spendableOf, toMilli } from '../src/lib/funds.js'

const funds = ({ magi = {}, l1 = {}, rc } = {}) => {
  const all = { hive: 0, hbd: 0, hbd_savings: 0, ...magi }
  return { magi: all, l1: { hive: 0, hbd: 0, ...l1 }, rc: rc ?? 10000 + all.hbd }
}
const plan = (costs, state, rcLimit = 10000) => planTopUp(costs, funds(state), rcLimit)

test('amounts become whole thousandths without float dust', () => {
  assert.equal(toMilli('1.001'), 1001)
  assert.equal(toMilli('0,300'), 300)
  assert.equal(toMilli(0.29), 290)
  assert.equal(toMilli(''), 0)
  assert.equal(toMilli('-1'), 0)
  assert.equal(toMilli(undefined), 0)
})

test('costs add up per asset and ignore other intents', () => {
  const allow = (token, limit) => ({ type: 'transfer.allow', args: { token, limit } })
  assert.deepEqual(
    costsOf([allow('hive', '1.000'), allow('hive', '0.500'), allow('hbd', '2.000'), { type: 'other', args: {} }]),
    { hive: 1500, hbd: 2000, hbd_savings: 0 },
  )
  assert.deepEqual(costsOf(undefined), { hive: 0, hbd: 0, hbd_savings: 0 })
})

test('spendable is Magi plus Hive, but savings only from Magi', () => {
  assert.deepEqual(spendableOf(funds({ magi: { hive: 1500, hbd_savings: 46 }, l1: { hive: 500, hbd: 7 } })), {
    hive: 2,
    hbd: 0.007,
    hbd_savings: 0.046,
  })
  assert.deepEqual(spendableOf(null), { hive: 0, hbd: 0, hbd_savings: 0 })
})

test('nothing is deposited while Magi covers the cost', () => {
  const result = plan({ hive: 1000 }, { magi: { hive: 1000 }, l1: { hive: 9000 } })
  assert.deepEqual(result, { deposit: { hive: 0, hbd: 0 }, missing: [], rcExtra: 0 })
})

test('only the missing part is deposited', () => {
  assert.equal(plan({ hive: 5000 }, { magi: { hive: 1200 }, l1: { hive: 9000 } }).deposit.hive, 3800)
  assert.equal(plan({ hbd: 5000 }, { l1: { hbd: 5000 } }).deposit.hbd, 5000)
})

test('too little in both wallets is reported and deposits nothing', () => {
  const result = plan({ hive: 5000 }, { magi: { hive: 1000 }, l1: { hive: 3999 } })
  assert.deepEqual(result.missing, ['hive'])
  assert.equal(result.deposit.hive, 0)
})

test('savings are never topped up', () => {
  const result = plan({ hbd_savings: 100 }, { magi: { hbd_savings: 99 }, l1: { hbd: 9000 } })
  assert.deepEqual(result.missing, ['hbd_savings'])
  assert.deepEqual(result.deposit, { hive: 0, hbd: 0 })
})

test('HBD locked for RC is deposited on top once the free allowance is used up', () => {
  // 1.000 HBD on Magi, 4.000 of the free 10.000 RC left: a limit of 10.000 locks 6.000 HBD.
  const state = { magi: { hbd: 1000 }, rc: 5000 }
  const covered = plan({ hbd: 1000 }, { ...state, l1: { hbd: 50000 } })
  assert.equal(covered.deposit.hbd, 6000)
  assert.equal(covered.rcExtra, 6000)

  const both = plan({ hbd: 3000 }, { ...state, l1: { hbd: 50000 } })
  assert.equal(both.deposit.hbd, 8000)
  assert.equal(both.rcExtra, 6000)

  // Not enough for the RC part: as much as there is, the cost itself is covered.
  const partly = plan({ hbd: 3000 }, { ...state, l1: { hbd: 2500 } })
  assert.equal(partly.deposit.hbd, 2500)
  assert.deepEqual(partly.missing, [])
})

test('RC does not affect HIVE payments', () => {
  assert.equal(plan({ hive: 1000 }, { rc: 0, l1: { hive: 9000 } }).deposit.hive, 1000)
})

test('deposits go to the gateway and credit the sender', () => {
  const symbols = { HIVE: 'HIVE', HBD: 'HBD' }
  assert.deepEqual(depositOps('alice', { hive: 0, hbd: 0 }, symbols), [])
  assert.deepEqual(depositOps('alice', { hive: 1234, hbd: 5 }, symbols), [
    ['transfer', { from: 'alice', to: 'vsc.gateway', amount: '1.234 HIVE', memo: 'to=alice' }],
    ['transfer', { from: 'alice', to: 'vsc.gateway', amount: '0.005 HBD', memo: 'to=alice' }],
  ])
})

test('a call is signed with the active key', () => {
  const [type, op] = callOp('alice', {
    netId: 'vsc-mainnet', contractId: 'vsc1x', action: 'go', payload: '1', rcLimit: 10000, intents: [],
  })
  assert.equal(type, 'custom_json')
  assert.deepEqual(op.required_auths, ['alice'])
  assert.deepEqual(op.required_posting_auths, [])
  assert.deepEqual(JSON.parse(op.json), {
    net_id: 'vsc-mainnet', contract_id: 'vsc1x', action: 'go', payload: '1', rc_limit: 10000, intents: [],
  })
})

test('the result of a call behind deposits is found by its position', () => {
  assert.equal(outputIdOf('abc', 0), 'abc')
  assert.equal(outputIdOf('abc', 2), 'abc-2')
})
