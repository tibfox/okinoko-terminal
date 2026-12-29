/** Reads what was typed into the command line. Pure, see test/cli.test.js. */

/** 'create ttt 1 hive "My game"' -> ['create', 'ttt', '1', 'hive', 'My game'] */
export const splitCommand = (line) =>
  [...line.matchAll(/"([^"]*)"|(\S+)/g)].map(([, quoted, word]) => quoted ?? word)

export class UsageError extends Error {}

/** "#12" and "12" */
export function parseId(text) {
  const id = String(text ?? '').replace(/^#/, '')
  if (!/^\d+$/.test(id)) throw new UsageError('The number is missing.')
  return id
}

/** Takes '1.5' and 'hive' (which is also the default). */
export function parseMoney(amount, asset = 'hive') {
  const value = String(amount ?? '').replace(',', '.')
  if (!/^\d+([.]\d{1,3})?$/.test(value) || Number(value) <= 0) throw new UsageError('The amount is missing. Use up to 3 decimals.')
  const key = asset.toLowerCase()
  const symbol = { hive: 'hive', tests: 'hive', hbd: 'hbd', tbd: 'hbd' }[key]
  if (!symbol) throw new UsageError(`"${asset}" is not known. Use hive or hbd.`)
  return { amount: Number(value).toFixed(3), asset: symbol }
}

const GAME_NAMES = {
  1: ['tictactoe', 'ttt', 'ttt3'],
  2: ['connect4', 'c4'],
  3: ['gomoku'],
  4: ['tictactoe5', 'ttt5'],
  5: ['squava'],
  6: ['gomokufreestyle', 'freestyle'],
}

export function parseGameType(text) {
  const name = String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const found = Object.entries(GAME_NAMES).find(([, names]) => names.includes(name))
  if (!found) throw new UsageError(`Choose a game: ${Object.values(GAME_NAMES).map(([first]) => first).join(', ')}.`)
  return Number(found[0])
}

/** "B2" is column B, row 2, as written around the board. A column alone is enough for Connect 4. */
export function parseCell(text, { rows, cols }) {
  const [, letter, number] = String(text ?? '').match(/^([a-z])(\d{1,2})?$/i) ?? []
  const col = letter ? letter.toUpperCase().charCodeAt(0) - 65 : -1
  const row = number ? Number(number) - 1 : null
  if (col < 0 || col >= cols || (row !== null && (row < 0 || row >= rows))) {
    throw new UsageError(`Choose a cell from A1 to ${String.fromCharCode(64 + cols)}${rows}.`)
  }
  return { row, col }
}

/** The names that start with what was typed; for the Tab key. */
export const complete = (typed, names) => names.filter((name) => name.startsWith(typed.toLowerCase()))

/** The closest name when nothing matches, or null. */
export function suggest(typed, names) {
  const distance = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i += 1) {
      const next = [i]
      for (let j = 1; j <= b.length; j += 1) {
        next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      }
      row = next
    }
    return row.at(-1)
  }
  const [best] = names.map((name) => [distance(typed.toLowerCase(), name), name]).sort(([a], [b]) => a - b)
  return best && best[0] <= 2 ? best[1] : null
}

/** A board as text, with the names of its columns and rows. */
export function drawBoard(board, { rows, cols }) {
  const header = `   ${Array.from({ length: cols }, (_, col) => String.fromCharCode(65 + col)).join(' ')}`
  const lines = Array.from({ length: rows }, (_, row) => {
    const cells = [...board.slice(row * cols, (row + 1) * cols)].map((cell) => ({ 1: 'X', 2: 'O' })[cell] ?? '.')
    return `${String(row + 1).padStart(2)} ${cells.join(' ')}`
  })
  return [header, ...lines].join('\n')
}
