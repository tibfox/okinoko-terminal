import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isGomoku, nextOpeningStone, openingPhase, placedStones, renumberExtra, swapParams,
} from '../src/components/StepGame/utils/swapOpening.js'

const at = (r, c, color) => ({ r, c, color })

test('phases follow the move type', () => {
  assert.equal(openingPhase('s_1', []), 'place')
  assert.equal(openingPhase('s_2', []), 'decide')
  assert.equal(openingPhase('S_3', []), 'color')
  assert.equal(openingPhase('swap', []), 'place')
})

test('"m" means opening until the colours are settled, then normal play', () => {
  assert.equal(openingPhase('m', []), 'place')
  assert.equal(openingPhase(null, [{ operation: 'choose', choice: 'add' }]), 'place')
  assert.equal(openingPhase('m', [{ operation: 'choose', choice: 'stay' }]), null)
  assert.equal(openingPhase('m', [{ operation: 'color', choice: null }]), null)
})

test('opening stones go X, O, X', () => {
  assert.equal(nextOpeningStone([]), 1)
  assert.equal(nextOpeningStone([at(0, 0, 1)]), 2)
  assert.equal(nextOpeningStone([at(0, 0, 1), at(0, 1, 2)]), 1)
  assert.equal(nextOpeningStone([at(0, 0, 1), at(0, 1, 1)]), 2)
  assert.equal(nextOpeningStone([at(0, 0, 2)]), 1)
  assert.equal(nextOpeningStone([at(0, 0, 1), at(0, 1, 2), at(0, 2, 1)]), null)
})

test('an incomplete placement is never sent', () => {
  assert.deepEqual(swapParams('place', [at(1, 2, 1)], 3), {
    __gameAction: undefined, __gameSwapOp: undefined, __gameSwapArgs: undefined,
  })
})

test('a complete placement carries row-col-colour', () => {
  assert.deepEqual(swapParams('place', [at(7, 7, 1), at(7, 8, 2), at(8, 7, 1)], 3), {
    __gameAction: 'g_swap', __gameSwapOp: 'place', __gameSwapArgs: ['7-7-1', '7-8-2', '8-7-1'],
  })
  assert.deepEqual(swapParams('add', [at(1, 1, 1), at(2, 2, 2)], 2).__gameSwapArgs, ['1-1-1', '2-2-2'])
})

test('removing the first extra stone turns the other into X', () => {
  assert.deepEqual(renumberExtra([at(2, 2, 2)]), [at(2, 2, 1)])
})

test('only stones count as placed', () => {
  assert.equal(placedStones([{ operation: 'place' }, { operation: 'Add' }, { operation: 'choose' }, {}]).length, 2)
})

test('gomoku variants are recognised by name and id', () => {
  for (const type of ['Gomoku', 'GomokuFreestyle', '3', '6']) assert.ok(isGomoku(type), type)
  for (const type of ['TicTacToe', 'Connect4', '1', null]) assert.ok(!isGomoku(type), String(type))
})
