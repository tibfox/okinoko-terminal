import test from 'node:test'
import assert from 'node:assert/strict'
import {
  daysSinceActivity, describeEnding, emptyBoard, landingRow, nextPlayer, replayMoves, resolvePlayers,
} from '../src/components/StepGame/utils/boardState.js'

const ttt = { rows: 3, cols: 3 }
const c4 = { rows: 6, cols: 7 }
const players = { playerX: 'hive:a', playerO: 'hive:b' }

test('moves land on the right cells for the right player', () => {
  const { board, lastCell, lastMoveBy } = replayMoves(ttt, [
    { by: 'hive:a', cell: 4 }, { by: 'hive:b', cell: '0' }, { by: 'hive:a', cell: 8 },
  ], players)
  assert.equal(board, '200010001')
  assert.equal(lastCell, 8)
  assert.equal(nextPlayer(players, lastMoveBy), 'hive:b')
})

test('cells outside the board are ignored', () => {
  const { board } = replayMoves(ttt, [{ by: 'hive:a', cell: 9 }, { by: 'hive:a', cell: -1 }, { by: 'hive:a', cell: null }], players)
  assert.equal(board, emptyBoard(ttt))
})

test('swap stones come first, by colour', () => {
  const { board } = replayMoves(ttt, [{ by: 'hive:b', cell: 2 }], players, [{ cell: 0, color: 1 }, { cell: 1, color: 2 }])
  assert.equal(board, '122000000')
})

test('X starts', () => assert.equal(nextPlayer(players, null), 'hive:a'))

test('nobody is next while a seat is empty', () => {
  assert.equal(nextPlayer({ playerX: 'hive:a', playerO: null }, null), null)
})

test('paying the first-move price takes X', () => {
  const game = { creator: 'hive:a', playerX: 'hive:a' }
  assert.deepEqual(resolvePlayers(game, { by: 'hive:b', fmp: '1000' }), { playerX: 'hive:b', playerO: 'hive:a' })
  assert.deepEqual(resolvePlayers(game, { by: 'hive:b', fmp: 0 }), { playerX: 'hive:a', playerO: 'hive:b' })
})

test('connect 4 stones stack, and a full column takes no more', () => {
  const column = Array.from({ length: 6 }, (_, i) => ({ by: i % 2 ? 'hive:b' : 'hive:a', cell: (5 - i) * 7 + 3 }))
  assert.equal(landingRow(emptyBoard(c4), c4, 3), 5)
  assert.equal(landingRow(replayMoves(c4, column.slice(0, 2), players).board, c4, 3), 3)
  assert.equal(landingRow(replayMoves(c4, column, players).board, c4, 3), null)
})

test('inactivity counts from the last move, then the join, then the fallback', () => {
  const now = Date.parse('2026-01-10T00:00:00Z')
  const joins = [{ indexer_ts: '2026-01-01T00:00:00Z' }]
  assert.equal(daysSinceActivity({ moves: [{ indexer_ts: '2026-01-08T00:00:00Z' }], joins }, 0, now), 2)
  assert.equal(daysSinceActivity({ joins }, 0, now), 9)
  assert.equal(daysSinceActivity({}, 3 * 24 * 60, now), 3)
})

test('endings are told from my side', () => {
  assert.equal(describeEnding({ event_type: 'won', winner: 'hive:a' }, 'hive:a').tone, 'win')
  assert.equal(describeEnding({ event_type: 'won', winner: 'hive:a' }, 'hive:b').tone, 'loss')
  assert.match(describeEnding({ event_type: 'resign', resigner: 'hive:b' }, 'hive:a').text, /b resigned/)
  assert.equal(describeEnding({ event_type: 'timeout', timedout: 'hive:a' }, 'hive:a').tone, 'loss')
  assert.equal(describeEnding(undefined, 'hive:a'), null)
})
