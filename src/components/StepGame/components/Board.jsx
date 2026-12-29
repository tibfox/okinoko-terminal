const columnName = (col) => String.fromCharCode(65 + col)

/**
 * Any of the grid games.
 *
 * look: 'letters' (tic tac toe), 'discs' (connect 4, squava), 'stones' (gomoku,
 * played on the crossings of the lines).
 *
 * cells: one entry per cell, row by row
 *   piece   'X' | 'O' | null
 *   mine    drawn solid; the other side is hollow, so shape tells them apart
 *   state   'draft' chosen but not sent, 'falling', 'last' the latest move
 *   playable
 */
export default function Board({ rows, cols, cells, look, onPlay, label }) {
  return (
    <div className={`board board--${look}`} style={{ '--rows': rows, '--cols': cols }} role="group" aria-label={label}>
      <div className="board__cols" aria-hidden="true">
        {Array.from({ length: cols }, (_, col) => <span key={col}>{columnName(col)}</span>)}
      </div>
      <div className="board__rows" aria-hidden="true">
        {Array.from({ length: rows }, (_, row) => <span key={row}>{row + 1}</span>)}
      </div>
      <div className="board__grid">
        {cells.map(({ piece, mine, state, playable }, index) => {
          const row = Math.floor(index / cols)
          const col = index % cols
          const place = `${columnName(col)}${row + 1}`
          return (
            <button
              key={index}
              type="button"
              className="cell"
              data-state={state}
              aria-label={piece ? `${place}: ${piece}${mine ? ', yours' : ''}${state === 'draft' ? ', not sent yet' : ''}` : place}
              disabled={!playable}
              onClick={() => onPlay(row, col)}
            >
              {piece && <span className={`piece ${mine ? 'piece--mine' : ''}`}>{look === 'discs' ? '' : piece}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
