import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { playBeep } from '../../lib/beep.js'
import Board from './components/Board.jsx'
import EmptyGamePanel from './components/EmptyGamePanel.jsx'
import GameFrame from './components/GameFrame.jsx'
import { useGameRecord } from './hooks/useGameRecord.js'
import { getBoardDimensions } from './utils/boardDimensions.js'
import { EMPTY, emptyBoard, landingRow, nextPlayer, replayMoves, resolvePlayers, X } from './utils/boardState.js'

const FALL_FRAME_MS = 100

const LOOKS = { Connect4: 'discs', Squava: 'discs' }

/** Tic tac toe (3x3, 5x5), Connect 4 and Squava. */
export default function GameFieldBase({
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
}) {
  const size = useMemo(() => getBoardDimensions(game?.type), [game?.type])
  const record = useGameRecord(game, user)
  const { data, me, hasPendingTx } = record
  const [selected, setSelected] = useState(null) // { row, col }
  const [falling, setFalling] = useState(null) // { row, col }
  const fallTimer = useRef(null)

  const { board, lastCell, players, next } = useMemo(() => {
    if (!size) return { board: '', lastCell: null, players: {}, next: null }
    if (!data) {
      const players = { playerX: game.playerX, playerO: game.playerY }
      const known = typeof game.board === 'string' && game.board.length === size.rows * size.cols
      return { board: known ? game.board : emptyBoard(size), lastCell: null, players, next: null }
    }
    const players = resolvePlayers(game, data.joins?.[0])
    const replay = replayMoves(size, data.moves ?? [], players)
    return { ...replay, players, next: nextPlayer(players, replay.lastMoveBy) }
  }, [data, size, game])

  const { playerX, playerO } = players
  const hasOpponent = Boolean(playerX && playerO)
  const isMyTurn = Boolean(hasOpponent && me && next === me)

  useEffect(() => {
    onStateChange?.({ playerX, playerY: playerO, hasOpponent, isMyTurn, nextPlayer: next })
  }, [playerX, playerO, hasOpponent, isMyTurn, next, onStateChange])

  const select = (cell) => {
    setSelected(cell)
    onSelectionChange?.(cell ? [{ r: cell.row, c: cell.col }] : [])
    const __gameCell = cell ? `${cell.row}|${cell.col}` : undefined
    setParams((prev) => (prev?.__gameCell === __gameCell ? prev : { ...prev, __gameCell }))
  }

  // A new move, or another game, makes the old choice meaningless.
  useEffect(() => {
    clearTimeout(fallTimer.current)
    setFalling(null)
    select(null)
    return () => clearTimeout(fallTimer.current)
  }, [game?.id, game?.state, lastCell])

  if (!game || !size) {
    return <EmptyGamePanel defaultGameTypeId={defaultGameTypeId} description={gameDescription} />
  }

  const isConnect4 = game.type === 'Connect4'

  const dropInto = (col) => {
    const target = landingRow(board, size, col)
    if (target === null) return
    clearTimeout(fallTimer.current)
    select(null)
    const fall = (row) => {
      if (row < target) {
        setFalling({ row, col })
        fallTimer.current = setTimeout(() => fall(row + 1), FALL_FRAME_MS)
        return
      }
      setFalling(null)
      select({ row: target, col })
      playBeep(1000, 25, 'square')
    }
    fall(0)
  }

  const play = (row, col) => {
    if (isConnect4) {
      dropInto(col)
      return
    }
    select({ row, col })
    playBeep(1000, 25, 'square')
  }

  // Someone just watching sees X as the solid side.
  const solidSide = me === playerO ? 'O' : 'X'
  const canPlay = isMyTurn && !hasPendingTx && !record.ending

  const cells = [...board].map((value, index) => {
    const row = Math.floor(index / size.cols)
    const col = index % size.cols
    const at = (cell) => cell?.row === row && cell?.col === col
    const taken = value !== EMPTY
    const state = !taken && at(selected) ? 'draft' : at(falling) ? 'falling' : index === lastCell ? 'last' : undefined
    const piece = taken ? (value === X ? 'X' : 'O') : state === 'draft' || state === 'falling' ? solidSide : null
    return {
      piece,
      mine: piece === solidSide,
      state,
      // In Connect 4 every free cell of a column drops into that column.
      playable: canPlay && !taken,
    }
  })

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
    >
      <Board {...size} cells={cells} look={LOOKS[game.type] ?? 'letters'} onPlay={play} label={`${game.type} board`} />
    </GameFrame>
  )
}
