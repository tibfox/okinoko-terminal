/*
 * Rebuilds a game from its recorded events. Pure functions, see test/board.test.js.
 *
 * A board is a string with one character per cell, row by row:
 * '0' empty, '1' player X, '2' player O.
 */

export const EMPTY = '0'
export const X = '1'
export const O = '2'

export const emptyBoard = ({ rows, cols }) => EMPTY.repeat(rows * cols)

/** Someone who paid the first-move price takes X from the creator. */
export function resolvePlayers(game, join) {
  let playerX = game?.playerX ?? game?.creator ?? null
  let playerO = game?.playerY ?? game?.opponent ?? null
  if (join?.by) {
    if (Number(join.fmp) > 0) {
      playerX = join.by
      playerO = game?.creator ?? playerO
    } else if (!playerO) {
      playerO = join.by
    }
  }
  return { playerX, playerO }
}

const cellIndex = (event, board) => {
  const index = Number(event.cell)
  return event.cell !== null && Number.isInteger(index) && index >= 0 && index < board.length ? index : null
}

/**
 * @param stones swap-opening stones that are on the board before the first move
 * @returns {{ board: string, lastCell: number|null, lastMoveBy: string|null }}
 */
export function replayMoves(size, moves, { playerX, playerO }, stones = []) {
  const board = [...emptyBoard(size)]
  let lastCell = null
  let lastMoveBy = null
  let count = 0

  for (const stone of stones) {
    const index = cellIndex(stone, board)
    if (index !== null) board[index] = Number(stone.color) === 2 ? O : X
  }
  for (const move of moves) {
    const index = cellIndex(move, board)
    if (index === null) continue
    if (playerX && move.by === playerX) board[index] = X
    else if (playerO && move.by === playerO) board[index] = O
    else board[index] = count % 2 === 0 ? X : O
    count += 1
    lastCell = index
    lastMoveBy = move.by
  }
  return { board: board.join(''), lastCell, lastMoveBy }
}

export function nextPlayer({ playerX, playerO }, lastMoveBy) {
  if (!playerX || !playerO) return null
  return lastMoveBy === playerX ? playerO : playerX
}

/** Lowest free row of a Connect 4 column, or null when it is full. */
export function landingRow(board, { rows, cols }, col) {
  for (let row = rows - 1; row >= 0; row -= 1) {
    if (board.charAt(row * cols + col) === EMPTY) return row
  }
  return null
}

/** Whole days since the last move, or since the game was joined. */
export function daysSinceActivity({ moves = [], joins = [] } = {}, fallbackMinutes = 0, now = Date.now()) {
  const timestamp = moves.at(-1)?.indexer_ts ?? joins[0]?.indexer_ts
  const minutes = timestamp ? (now - new Date(timestamp).getTime()) / 60_000 : fallbackMinutes || 0
  return Math.floor(minutes / (24 * 60))
}

const handle = (account) => account?.replace(/^hive:/, '') || 'Unknown player'

/** The line above a finished game, from `me`'s point of view. */
export function describeEnding(event, me) {
  if (!event) return null
  const { event_type: type, winner, resigner, timedout } = event
  if (type === 'draw') return { tone: 'draw', text: 'Game ended in a draw.' }
  if (type === 'won' && winner) {
    return winner === me
      ? { tone: 'win', text: 'You won the game!' }
      : { tone: 'loss', text: `${handle(winner)} won the game.` }
  }
  if (type === 'resign' && resigner) {
    return resigner === me
      ? { tone: 'loss', text: 'You resigned from this game.' }
      : { tone: 'win', text: `${handle(resigner)} resigned. You win!` }
  }
  if (type === 'timeout' && timedout) {
    return timedout === me
      ? { tone: 'loss', text: 'You lost on timeout.' }
      : { tone: 'win', text: `${handle(timedout)} timed out. You win!` }
  }
  return null
}
