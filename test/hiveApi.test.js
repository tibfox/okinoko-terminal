import test from 'node:test'
import assert from 'node:assert/strict'
import { callHive, fetchHiveBalances } from '../src/lib/hiveApi.js'

const NODES = ['https://one', 'https://two', 'https://three']

/** Answers per node: a result, or an Error to throw. */
const withNodes = async (answers, run) => {
  const asked = []
  const original = globalThis.fetch
  globalThis.fetch = async (url) => {
    asked.push(url)
    if (answers[url] instanceof Error) throw answers[url]
    return { json: async () => answers[url] }
  }
  try {
    return [await run(), asked]
  } finally {
    globalThis.fetch = original
  }
}

test('a node that fails is skipped, and the working one is kept', async () => {
  const answers = { [NODES[0]]: new Error('down'), [NODES[1]]: { error: { message: 'busy' } }, [NODES[2]]: { result: 'ok' } }
  const [first, asked] = await withNodes(answers, () => callHive(NODES, 'x', []))
  assert.equal(first, 'ok')
  assert.deepEqual(asked, NODES)
  const [, askedAgain] = await withNodes(answers, () => callHive(NODES, 'x', []))
  assert.deepEqual(askedAgain, [NODES[2]])
})

test('it fails when no node answers', async () => {
  const down = Object.fromEntries(NODES.map((node) => [node, new Error('down')]))
  await assert.rejects(withNodes(down, () => callHive(NODES, 'x', [])), /down/)
})

test('balances come without their symbol', async () => {
  const answers = Object.fromEntries(NODES.map((node) => [node, { result: [{ balance: '1.234 TESTS', hbd_balance: '0.000 TBD' }] }]))
  const [balances] = await withNodes(answers, () => fetchHiveBalances(NODES, 'alice'))
  assert.deepEqual(balances, { hive: '1.234', hbd: '0.000' })
})
