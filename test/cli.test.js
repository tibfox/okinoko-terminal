import test from 'node:test'
import assert from 'node:assert/strict'
import { complete, drawBoard, parseCell, parseGameType, parseId, parseMoney, splitCommand, suggest, UsageError } from '../src/lib/cli/parse.js'
import { depositOp, stakeOps, unstakeOp, withdrawOp } from '../src/lib/walletOps.js'

test('a line is split into words, quotes keep them together', () => {
  assert.deepEqual(splitCommand('  create ttt 1 hive "My best game" '), ['create', 'ttt', '1', 'hive', 'My best game'])
  assert.deepEqual(splitCommand(''), [])
})

test('ids, money and games', () => {
  assert.equal(parseId('#42'), '42')
  assert.throws(() => parseId('x'), UsageError)
  assert.deepEqual(parseMoney('1,5', 'HBD'), { amount: '1.500', asset: 'hbd' })
  assert.deepEqual(parseMoney('2'), { amount: '2.000', asset: 'hive' })
  for (const bad of [['0'], ['-1'], ['1.2345'], ['1e3'], ['1', 'btc'], []]) assert.throws(() => parseMoney(...bad), UsageError)
  assert.equal(parseGameType('Connect-4'), 2)
  assert.equal(parseGameType('ttt'), 1)
  assert.throws(() => parseGameType('chess'), UsageError)
})

test('cells are named like on the board', () => {
  const size = { rows: 6, cols: 7 }
  assert.deepEqual(parseCell('b2', size), { row: 1, col: 1 })
  assert.deepEqual(parseCell('G', size), { row: null, col: 6 })
  for (const bad of ['H1', 'A7', 'A0', '12', '']) assert.throws(() => parseCell(bad, size), UsageError)
})

test('help with typing', () => {
  assert.deepEqual(complete('lo', ['login', 'lotteries', 'join']), ['login', 'lotteries'])
  assert.equal(suggest('jion', ['join', 'games']), 'join')
  assert.equal(suggest('xyzxyz', ['join', 'games']), null)
})

test('a board is drawn with its names', () => {
  assert.equal(drawBoard('100020000', { rows: 3, cols: 3 }), '   A B C\n 1 X . .\n 2 . O .\n 3 . . .')
})

test('wallet operations name the network and use the active key', () => {
  const network = { vscNetworkId: 'vsc-mainnet', hiveSymbols: { HIVE: 'HIVE', HBD: 'HBD' } }
  assert.deepEqual(depositOp('al', network, { amount: '1.000', asset: 'hbd' })[1], { from: 'al', to: 'vsc.gateway', amount: '1.000 HBD', memo: 'to=al' })
  const [, withdraw] = withdrawOp('al', network, { amount: '1.000', asset: 'hive', receiver: 'bo' })
  assert.deepEqual(withdraw.required_auths, ['al'])
  assert.deepEqual(JSON.parse(withdraw.json), { net_id: 'vsc-mainnet', from: 'hive:al', to: 'hive:bo', asset: 'hive', amount: '1.000' })
  const funds = { magi: { hive: 400, hbd: 0, hbd_savings: 0 }, l1: { hive: 5000, hbd: 0 }, rc: 0 }
  const [transfer, stake] = stakeOps('al', network, { amount: '1.000', funds })
  assert.equal(transfer[1].amount, '0.600 HIVE')
  assert.equal(JSON.parse(stake[1].json).net_id, 'vsc-mainnet')
  assert.throws(() => stakeOps('al', network, { amount: '9.000', funds }), /do not have/)
  assert.equal(unstakeOp('al', network, { amount: '1.000' })[1].id, 'vsc.consensus_unstake')
})
