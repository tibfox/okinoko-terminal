import { useMemo } from 'preact/hooks'
import { DEEP_LINK_TYPES } from '../../../hooks/useDeepLink.js'
import { formatUTC } from '../../../lib/friendlyDates.js'
import ShareButton from '../../common/ShareButton.jsx'
import Button from '../../ui/Button.jsx'
import { Collapsible } from '../../ui/Collapsible.jsx'
import DataTable from '../../ui/DataTable.jsx'
import Loading from '../../ui/Loading.jsx'
import { claimTimeout, resignGame, TIMEOUT_DAYS } from '../gameActions.js'
import { useGameEvents } from '../hooks/useGameRecord.js'
import { getBoardDimensions } from '../utils/boardDimensions.js'
import { daysSinceActivity } from '../utils/boardState.js'
import { isGomoku, STONE_O } from '../utils/swapOpening.js'

const RULES = {
  tictactoe: { win: '3 in a row', lose: 'Opponent gets 3 in a row' },
  tictactoe5: { win: '4 in a row', lose: 'Opponent gets 4 in a row' },
  connect4: { win: '4 in a row', lose: 'Opponent gets 4 in a row' },
  squava: { win: '4 in a row', lose: 'You get 3 in a row OR opponent gets 4 in a row' },
  gomoku: { win: 'Exactly 5 in a row (not more)', lose: 'Opponent gets exactly 5 in a row' },
  freestyle: { win: '5 or more in a row', lose: 'Opponent gets 5 or more in a row' },
}

const rulesFor = (type) => {
  const key = String(type || '').trim().toLowerCase()
  if (key.includes('freestyle')) return RULES.freestyle
  if (key.includes('gomoku')) return RULES.gomoku
  return RULES[key] ?? null
}

const handle = (account) => account?.replace(/^hive:/, '') || '—'

/** Same naming as the labels around the board: column letter, row number. */
const cellName = (cell, size) => {
  const index = Number(cell)
  if (!size || cell === null || !Number.isInteger(index) || index < 0) return '—'
  return `${String.fromCharCode(65 + (index % size.cols))}${Math.floor(index / size.cols) + 1}`
}

const describeSwap = (swap, size) => {
  const operation = (swap.operation || '').toLowerCase()
  const stone = Number(swap.color) === STONE_O ? 'O' : 'X'
  if (operation === 'place' || operation === 'add') return `Swap ${stone} ${cellName(swap.cell, size)}`
  if (operation === 'choose') return `Swap decision: ${swap.choice || '—'}`
  if (operation === 'color') return `Swap color choice: ${stone}`
  return `Swap ${operation || 'event'}`
}

/** Moves and opening events, newest first. */
const buildHistory = (game, data) => {
  const size = getBoardDimensions(game.type)
  const events = (data?.moves ?? []).map((move) => ({ ...move, text: cellName(move.cell, size) }))
  if (isGomoku(game.type)) {
    for (const swap of data?.swaps ?? []) events.push({ ...swap, text: describeSwap(swap, size) })
  }
  const time = (event) => (event.indexer_ts ? new Date(event.indexer_ts).getTime() : 0)
  return events.sort(
    (a, b) => Number(b.indexer_block_height) - Number(a.indexer_block_height) || time(b) - time(a),
  )
}

export default function GameDetails({ game, opponentName, isMyTurn, swapInfo, onResign, onTimeout }) {
  const { data, fetching, error } = useGameEvents(game)
  const history = useMemo(() => buildHistory(game, data), [game, data])

  const hasOpponent = Boolean(game.playerX && game.playerY)
  const idleDays = daysSinceActivity(data, game.lastMoveMinutesAgo)
  const rules = rulesFor(game.type)

  return (
    <div className="fill">
      <h2 className="heading">
        <span className="grow truncate">{game.name || `Game #${game.id}`}</span>
        {hasOpponent
          ? <ShareButton type={DEEP_LINK_TYPES.GAME} id={game.id} text="Watch this game on the Ōkinoko Terminal:" />
          : <ShareButton type={DEEP_LINK_TYPES.GAME} id={game.id} label="Challenge a friend" variant="primary" />}
      </h2>

      <table className="kv">
        <tbody>
          <tr>
            <th scope="row">Opponent</th>
            <td>{opponentName ? handle(opponentName) : 'nobody joined yet'}</td>
          </tr>
          <tr>
            <th scope="row">Prize pool</th>
            <td>{game.bet > 0 ? `${(game.bet * 2).toFixed(3)} ${String(game.asset).toUpperCase()}` : 'none'}</td>
          </tr>
          {rules && (
            <>
              <tr>
                <th scope="row">Win</th>
                <td>{rules.win}</td>
              </tr>
              <tr>
                <th scope="row">Lose</th>
                <td>{rules.lose}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      <div className="flex wrap gap-2">
        <Button
          small
          onClick={() => resignGame(game, hasOpponent, onResign)}
          title={hasOpponent ? 'Forfeit the game, your opponent wins.' : 'Remove this game from the lobby.'}
        >
          {hasOpponent ? 'Resign' : 'Cancel game'}
        </Button>
        {hasOpponent && (
          <Button
            small
            disabled={isMyTurn || idleDays < TIMEOUT_DAYS}
            onClick={() => claimTimeout(game, onTimeout)}
            title={`Win if your opponent has not moved for ${TIMEOUT_DAYS} days.`}
          >
            Claim timeout
          </Button>
        )}
      </div>

      {swapInfo && (
        <div className="line p-3">
          <div className="bright upper">{swapInfo.title}</div>
          <div>{swapInfo.text}</div>
          {swapInfo.progress && <div className="dim">{swapInfo.progress}</div>}
          {swapInfo.next && <div className="accent">{swapInfo.next}</div>}
        </div>
      )}

      <Collapsible title={`History (${history.length})`}>
        {error && <p className="err">Unable to load moves.</p>}
        {!error && !data && fetching && <Loading>Loading moves...</Loading>}
        {data && history.length === 0 && <p className="dim">No moves yet.</p>}
        {history.length > 0 && (
          <DataTable
            headers={['Player', 'Move', { label: 'Time', style: { textAlign: 'right' } }]}
            rows={history.map((event, index) => ({
              key: `${event.indexer_block_height}-${event.cell}-${index}`,
              cells: [
                handle(event.by),
                <span className="bright">{event.text}</span>,
                { content: event.indexer_ts ? formatUTC(event.indexer_ts) : '—', style: { textAlign: 'right' } },
              ],
            }))}
          />
        )}
      </Collapsible>
    </div>
  )
}
