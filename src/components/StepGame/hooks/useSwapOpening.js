import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { playBeep } from '../../../lib/beep.js'
import { nextOpeningStone, openingPhase, renumberExtra, STONE_O, STONE_X, swapParams } from '../utils/swapOpening.js'

const letter = (color) => (color === STONE_O ? 'O' : 'X')
const sameArgs = (a, b) => (a?.join(';') ?? null) === (b?.join(';') ?? null)

/**
 * State of the Swap2 opening: the stones put down but not sent yet, and the
 * choices on offer. Keeps the transaction parameters in step with them.
 */
export function useSwapOpening({ game, moveType, swaps, isMyTurn, pending, setParams, onExecute, selectCells }) {
  const [isAdding, setIsAdding] = useState(false)
  const [drafts, setDrafts] = useState([]) // [{ r, c, color }]
  const phase = openingPhase(moveType, swaps)

  const syncParams = useCallback(
    (next, extra) => {
      setParams((prev = {}) => {
        const unchanged =
          prev.__gameAction === next.__gameAction &&
          prev.__gameSwapOp === next.__gameSwapOp &&
          sameArgs(prev.__gameSwapArgs, next.__gameSwapArgs) &&
          Object.entries(extra ?? {}).every(([key, value]) => prev[key] === value)
        return unchanged ? prev : { ...prev, ...extra, ...next }
      })
    },
    [setParams],
  )

  const clear = useCallback(() => {
    setIsAdding(false)
    setDrafts([])
    selectCells([])
  }, [selectCells])

  useEffect(clear, [game?.id, clear])

  // Leaving a phase drops whatever was put down in it.
  const previousPhase = useRef(phase)
  useEffect(() => {
    if (previousPhase.current === phase) return
    previousPhase.current = phase
    clear()
    // Once the colours are settled, the next stone is an ordinary move again.
    syncParams({ ...swapParams(null, [], 1), __gameAction: phase === null ? 'g_move' : undefined })
  }, [phase, clear, syncParams])

  const placeStone = (r, c) => {
    const isSame = (stone) => stone.r === r && stone.c === c
    const already = drafts.some(isSame)
    let next

    if (phase === 'place') {
      if (already) next = drafts.filter((stone) => !isSame(stone))
      else {
        const color = nextOpeningStone(drafts)
        if (color === null) return
        next = [...drafts, { r, c, color }]
      }
      setDrafts(next)
      selectCells(next)
      syncParams(swapParams('place', next, 3), { __gameCell: undefined })
    } else {
      if (already) next = renumberExtra(drafts.filter((stone) => !isSame(stone)))
      else if (drafts.length >= 2) return
      else next = [...drafts, { r, c, color: drafts.length === 0 ? STONE_X : STONE_O }]
      setDrafts(next)
      selectCells(next)
      syncParams(swapParams('add', next, 2))
    }
    if (!already) playBeep(1000, 25, 'square')
  }

  const startAdding = useCallback(() => {
    if (phase !== 'decide' || !isMyTurn || isAdding) return
    setIsAdding(true)
    setDrafts([])
    selectCells([])
    syncParams(swapParams('add', [], 2))
  }, [phase, isMyTurn, isAdding, selectCells, syncParams])

  const execute = (op, arg) =>
    onExecute?.({ __gameId: game.id, __gameAction: 'g_swap', __gameSwapOp: op, __gameSwapArgs: [arg] })

  const info = useMemo(() => {
    const whose = (mine, theirs) => (isMyTurn ? mine : theirs)
    if (phase === 'place') {
      const os = drafts.filter(({ color }) => color === STONE_O).length
      const xs = drafts.length - os
      const missing = [xs < 2 && `${2 - xs} X`, os < 1 && `${1 - os} O`].filter(Boolean)
      const next = nextOpeningStone(drafts)
      return {
        title: whose('Swap opening', 'Swap opening (opponent placing)'),
        text: 'Place three stones (two X, one O) to start the Swap2 opening.',
        progress: missing.length ? `Remaining: ${missing.join(' and ')}` : 'All swap stones placed',
        next: next && `Next stone: ${letter(next)}`,
      }
    }
    if (isAdding) {
      return {
        title: 'Placing two more',
        text: 'Place two extra stones; the opponent will pick their final color.',
        progress: drafts.length < 2 ? `Remaining: ${2 - drafts.length}` : 'Ready to submit',
        next: drafts.length < 2 && `Next stone: ${letter(drafts.length === 0 ? STONE_X : STONE_O)}`,
      }
    }
    if (phase === 'decide') {
      return {
        title: whose('Swap decision', 'Waiting for the swap decision'),
        text: 'Choose to stay, swap colors, or place two extra stones.',
      }
    }
    if (phase === 'color') {
      return {
        title: whose('Final color', 'Waiting for the color choice'),
        text: 'Two extra stones were placed. Now the final color is picked.',
      }
    }
    return null
  }, [phase, isAdding, isMyTurn, drafts])

  const choices = (() => {
    if (!isMyTurn || isAdding) return null
    const disabled = Boolean(pending)
    if (phase === 'decide') {
      return [
        { label: 'Stay', disabled, run: () => execute('choose', 'stay') },
        { label: 'Swap', disabled, run: () => execute('choose', 'swap') },
        { label: 'Place two more', disabled, run: startAdding },
      ]
    }
    if (phase === 'color') {
      return [
        { label: 'Play as X', disabled, run: () => execute('color', '1') },
        { label: 'Play as O', disabled, run: () => execute('color', '2') },
      ]
    }
    return null
  })()

  return { phase, isPlacing: phase === 'place' || isAdding, drafts, placeStone, info, choices }
}
