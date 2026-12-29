/*
 * Swap2 opening of Gomoku. Pure functions, see test/swap.test.js.
 *
 *   place   the first player puts down X, O, X
 *   decide  the second player stays, swaps, or places two more
 *   add     ...placing those two (X, then O)
 *   color   the first player picks a colour
 *   null    normal play
 */

export const STONE_X = 1
export const STONE_O = 2

export const isGomoku = (type) => {
  const key = String(type || '').trim().toLowerCase()
  return key.includes('gomoku') || key === 'gomokofreestyle' || key === '3' || key === '6'
}

const lower = (value) => (value || '').toLowerCase()

/** The opening is over once somebody settled the colours. */
const isSettled = (swaps) =>
  swaps.some(({ operation, choice }) => {
    const op = lower(operation)
    return op === 'color' || (op === 'choose' && ['stay', 'swap'].includes(lower(choice)))
  })

export function openingPhase(moveType, swaps) {
  const stage = String(moveType || 'm').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
  if ((!stage || stage === 'm') && !isSettled(swaps)) return 'place'
  if (['s1', 'swap', 'swap1'].includes(stage)) return 'place'
  if (['s2', 'swap2'].includes(stage)) return 'decide'
  if (['s3', 'swap3'].includes(stage)) return 'color'
  return null
}

export const placedStones = (swaps) => swaps.filter(({ operation }) => ['place', 'add'].includes(lower(operation)))

/** Colour of the next opening stone: two X and one O, X first. */
export function nextOpeningStone(placements) {
  if (placements.length === 0) return STONE_X
  if (placements.length === 1) return placements[0].color === STONE_X ? STONE_O : STONE_X
  if (placements.length === 2) {
    const xs = placements.filter(({ color }) => color !== STONE_O).length
    if (xs < 2) return STONE_X
    return placements.length - xs < 1 ? STONE_O : null
  }
  return null
}

/** The two extra stones are always X, then O. */
export const renumberExtra = (placements) =>
  placements.map((stone, index) => ({ ...stone, color: index === 0 ? STONE_X : STONE_O }))

/** Transaction parameters for stones that are complete; undefined clears them. */
export function swapParams(op, placements, needed) {
  const isComplete = placements.length === needed
  return {
    __gameAction: isComplete ? 'g_swap' : undefined,
    __gameSwapOp: isComplete ? op : undefined,
    __gameSwapArgs: isComplete ? placements.map(({ r, c, color }) => `${r}-${c}-${color}`) : undefined,
  }
}
