import { useEffect } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { useQuery } from '@urql/preact'
import { NEWS_QUERY } from '../../data/news_gql.js'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'
import { formatUTC } from '../../lib/friendlyDates.js'
import { useNavigation } from '../../lib/navigationContext.js'
import { GAME_TYPE_OPTIONS } from '../StepGame/gameTypes.js'
import Loading from '../ui/Loading.jsx'

const REFRESH_MS = 30_000
const MAX_WINNERS = 5

const handle = (address) => `@${String(address ?? '').replace(/^hive:/, '')}`
const gameLabel = (type) => GAME_TYPE_OPTIONS.find(({ id }) => id === Number(type))?.label ?? 'Game'
const coins = (amount, asset) => `${Number(amount).toFixed(3)} ${String(asset).toUpperCase()}`
// Bets are stored in thousandths, lottery amounts are not.
const bet = (amount, asset, factor = 1) => (amount > 0 ? coins((amount * factor) / 1000, asset) : 'for fun')

function timeLeft(deadline) {
  const minutes = Math.floor((Number(deadline) * 1000 - Date.now()) / 60_000)
  if (minutes <= 0) return 'draw is due'
  if (minutes < 60) return `${minutes}m left`
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}h left`
  return `${Math.floor(minutes / (24 * 60))}d left`
}

/** Both kinds of wins in one list, newest first. */
const mergeWinners = ({ lotteryWins = [], gameWins = [] }) =>
  [
    ...lotteryWins.map((win) => ({
      key: `lottery-${win.id}-${win.winner}`,
      winner: win.winner,
      prize: coins(win.amount, win.asset),
      place: `lottery #${win.id}`,
      time: win.indexer_ts,
    })),
    ...gameWins.map((win) => ({
      key: `game-${win.id}`,
      winner: win.winner,
      prize: win.betamount > 0 ? bet(win.betamount, win.betasset, 2) : null,
      place: gameLabel(win.type),
      time: win.indexer_ts,
    })),
  ]
    .sort((a, b) => String(b.time).localeCompare(String(a.time)))
    .slice(0, MAX_WINNERS)

/** What is going on right now. Everything can be opened with a click. */
export default function News() {
  const { user } = useAioha()
  const { openLink } = useNavigation()
  const [{ data, error }, refetch] = useQuery({
    query: NEWS_QUERY,
    variables: { user: user ? `hive:${user.replace(/^hive:/, '')}` : '' },
    requestPolicy: 'cache-and-network',
  })

  useEffect(() => {
    const id = setInterval(() => document.hidden || refetch({ requestPolicy: 'network-only' }), REFRESH_MS)
    return () => clearInterval(id)
  }, [refetch])

  if (!data) return error ? <p className="dim">The news could not be loaded.</p> : <Loading>Loading news...</Loading>

  return (
    <div className="news">
      {data.myTurn.length > 0 && (
        <Section title="Your turn">
          {data.myTurn.map((game) => (
            <Item
              key={game.id}
              title={game.name || `Game #${game.id}`}
              note={`${gameLabel(game.type)} against ${handle(game.creator.endsWith(`:${user}`) ? game.joiner : game.creator)}`}
              value="Play >"
              isAlert
              onClick={() => openLink(DEEP_LINK_TYPES.GAME, game.id)}
            />
          ))}
        </Section>
      )}

      <Section title="Open games" empty="No open games. Create one!">
        {data.openGames.map((game) => (
          <Item
            key={game.id}
            title={game.name || `Game #${game.id}`}
            note={`${gameLabel(game.type)} by ${handle(game.creator)}`}
            value={bet(game.betamount, game.betasset)}
            onClick={() => openLink(DEEP_LINK_TYPES.GAME, game.id)}
          />
        ))}
      </Section>

      <Section title="Lotteries" empty="No lottery is running.">
        {data.lotteries.map((lottery) => (
          <Item
            key={lottery.id}
            title={lottery.name || `Lottery #${lottery.id}`}
            note={`Ticket ${coins(lottery.ticket_price, lottery.asset)}, ${timeLeft(lottery.deadline)}`}
            value={`Pot ${coins(lottery.ticket_price * lottery.total_tickets_sold, lottery.asset)}`}
            onClick={() => openLink(DEEP_LINK_TYPES.LOTTERY, lottery.id)}
          />
        ))}
      </Section>

      <Section title="Latest winners" empty="Nobody has won yet.">
        {mergeWinners(data).map(({ key, winner, prize, place, time }) => (
          <Item key={key} title={handle(winner)} note={`${place}, ${formatUTC(time)}`} value={prize ?? 'for fun'} />
        ))}
      </Section>
    </div>
  )
}

function Section({ title, empty, children }) {
  return (
    <section>
      <h2 className="heading">{title}</h2>
      <ul className="news__list">
        {children}
        {empty && children.length === 0 && <li className="dim">{empty}</li>}
      </ul>
    </section>
  )
}

function Item({ title, note, value, isAlert, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <li>
      <Tag type={onClick && 'button'} className={`news__item ${isAlert ? 'news__item--alert' : ''}`} onClick={onClick}>
        <span className="news__title">{title}</span>
        <span className="news__value">{value}</span>
        <span className="news__note">{note}</span>
      </Tag>
    </li>
  )
}
