import { useCallback, useEffect, useMemo, useState } from 'preact/hooks'
import { playBeep } from '../../lib/beep.js'
import Button from '../ui/Button.jsx'
import Board from './components/Board.jsx'
import EmptyGamePanel from './components/EmptyGamePanel.jsx'
import GameFrame from './components/GameFrame.jsx'
import { useGameRecord } from './hooks/useGameRecord.js'
import { useSwapOpening } from './hooks/useSwapOpening.js'
import { getBoardDimensions } from './utils/boardDimensions.js'
import { EMPTY, emptyBoard, nextPlayer, replayMoves, resolvePlayers, X } from './utils/boardState.js'
import { placedStones, STONE_O } from './utils/swapOpening.js'

const sameAccount = (a, b) =>
  Boolean(a && b) && a.replace(/^hive:/i, '').toLowerCase() === b.replace(/^hive:/i, '').toLowerCase()

const toMoveParam = (cells) => {
  if (cells.length === 0) return undefined
  if (cells.length === 1) return `${cells[0].r}|${cells[0].c}`
  return cells.map(({ r, c }) => `${r},${c}`).join(';')
}

const NO_SWAPS = []

export default function GameFieldGomoku({
  game,
  user,
  onSelectionChange,
  setParams,
  handleResign,
  handleTimeout,
  isMobile,
  onStateChange,
  defaultGameTypeId,
  gameDescription,
  onExecuteAction,
  pendingAction,
  onSwapInfoChange,
}) {
  const size = useMemo(() => getBoardDimensions(game?.type), [game?.type])
  const record = useGameRecord(game, user)
  const { data, me, hasPendingTx } = record
  const [selected, setSelected] = useState([]) // [{ r, c }]
  const swaps = data?.swaps ?? NO_SWAPS
  const state = data?.stateinfo?.[0]

  const { board, lastCell, playerX, playerO, next } = useMemo(() => {
    if (!size) return { board: '', lastCell: null }
    if (!data) {
      return { board: emptyBoard(size), lastCell: null, playerX: game.playerX, playerO: game.playerY, next: game.nextTurnPlayer }
    }
    // While a game runs, the indexer's view of who holds which colour is final.
    const players = state
      ? { playerX: state.x_player ?? game.playerX ?? game.creator, playerO: state.o_player ?? game.playerY ?? game.opponent }
      : resolvePlayers(game, data.joins?.[0])
    const replay = replayMoves(size, data.moves ?? [], players, placedStones(swaps))
    return {
      ...replay,
      ...players,
      next: state?.next_turn_player ?? game.nextTurnPlayer ?? nextPlayer(players, replay.lastMoveBy),
    }
  }, [data, size, game, swaps, state])

  const hasOpponent = Boolean(playerX && playerO)
  const isMyTurn = Boolean(hasOpponent && me && next === me)

  useEffect(() => {
    onStateChange?.({ playerX, playerY: playerO, hasOpponent, isMyTurn, nextPlayer: next })
  }, [playerX, playerO, hasOpponent, isMyTurn, next, onStateChange])

  const selectCells = useCallback(
    (cells) => {
      const coords = cells.map(({ r, c }) => ({ r, c }))
      setSelected(coords)
      onSelectionChange?.(coords)
      const __gameCell = toMoveParam(coords)
      setParams((prev) => (prev?.__gameCell === __gameCell ? prev : { ...prev, __gameCell }))
    },
    [onSelectionChange, setParams],
  )

  const opening = useSwapOpening({
    game,
    moveType: state?.movetype || game?.moveType || game?.state,
    swaps,
    isMyTurn,
    pending: pendingAction,
    setParams,
    onExecute: onExecuteAction,
    selectCells,
  })

  useEffect(() => {
    onSwapInfoChange?.(opening.info)
  }, [onSwapInfoChange, opening.info])

  // A new stone on the board makes the old choice meaningless.
  useEffect(() => {
    if (lastCell !== null) selectCells([])
  }, [lastCell, selectCells])

  if (!game || !size) {
    return <EmptyGamePanel defaultGameTypeId={defaultGameTypeId} description={gameDescription} />
  }

  const canPlay = isMyTurn && !hasPendingTx && !record.ending && !opening.choices

  const play = (r, c) => {
    if (opening.isPlacing) {
      opening.placeStone(r, c)
      return
    }
    selectCells([{ r, c }])
    playBeep(1000, 25, 'square')
  }

  // Someone just watching sees X as the solid side.
  const isMine = sameAccount(me, playerO) ? (piece) => piece === 'O' : (piece) => piece === 'X'
  const myPiece = isMine('O') ? 'O' : 'X'

  const cells = [...board].map((value, index) => {
    const r = Math.floor(index / size.cols)
    const c = index % size.cols
    const here = (stone) => stone.r === r && stone.c === c
    if (value !== EMPTY) {
      const piece = value === X ? 'X' : 'O'
      return { piece, mine: isMine(piece), state: index === lastCell ? 'last' : undefined, playable: false }
    }
    const draft = opening.drafts.find(here)
    const piece = draft ? (draft.color === STONE_O ? 'O' : 'X') : selected.some(here) ? myPiece : null
    return {
      piece,
      // Colours are still open during the opening: X is simply the solid one.
      mine: draft ? piece === 'X' : Boolean(piece),
      state: piece ? 'draft' : undefined,
      playable: canPlay,
    }
  })

  // Above the board, not over it: the stones are what the choice depends on.
  const prompt = opening.choices && (
    <div className="game__prompt">
      <span className="grow">{opening.info.text}</span>
      {opening.choices.map(({ label, disabled, run }) => (
        <Button key={label} small variant="primary" disabled={disabled} onClick={run}>{label}</Button>
      ))}
    </div>
  )

  return (
    <GameFrame
      game={game}
      record={record}
      hasOpponent={hasOpponent}
      isMyTurn={isMyTurn}
      nextPlayer={next}
      isMobile={isMobile}
      onResign={handleResign}
      onTimeout={handleTimeout}
      prompt={prompt}
    >
      <Board {...size} cells={cells} look="stones" onPlay={play} label="Gomoku board" />
    </GameFrame>
  )
}
