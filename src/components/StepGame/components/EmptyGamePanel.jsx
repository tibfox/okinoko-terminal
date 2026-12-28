import { useMemo, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { useQuery } from '@urql/preact'
import {
  PLAYER_LEADERBOARD_QUERY,
  PLAYER_LEADERBOARD_SEASON_QUERY,
  COMPLETED_GAMES_HISTORY_QUERY,
} from '../../../data/inarow_gql.js'
import { GAME_TYPE_OPTIONS } from '../gameTypes.js'
import DataTable from '../../ui/DataTable.jsx'
import Loading from '../../ui/Loading.jsx'
import Notice from '../../ui/Notice.jsx'
import SortButton from '../../ui/SortButton.jsx'
import { Tabs } from '../../ui/Tabs.jsx'
import { getCookie, setCookie } from '../../../lib/cookies.js'

const DEFAULT_LEADERBOARD_GAME_TYPE = GAME_TYPE_OPTIONS[0]?.id ?? 1

const LEADERBOARD_FIELD_MAP = {
  player: 'player',
  ratio: 'win_ratio',
  wins: 'wins',
  games: 'games_played',
  draws: 'draws',
  losses: 'losses',
  active: 'active_games',
}

const LEADERBOARD_COLUMNS = [
  { key: 'player', label: 'Player' },
  { key: 'ratio', label: 'Ratio', align: 'right' },
  { key: 'wins', label: 'Wins', align: 'right' },
  { key: 'games', label: 'Joined', align: 'right' },
  { key: 'active', label: 'Active', align: 'right' },
  { key: 'draws', label: 'Draws', align: 'right' },
  { key: 'losses', label: 'Losses', align: 'right' },
]

const HISTORY_COLUMNS = [
  { key: 'name', label: 'Game' },
  { key: 'opponent', label: 'Opponent' },
  { key: 'outcome', label: 'Outcome' },
  { key: 'bet', label: 'Bet', align: 'right' },
  { key: 'completed', label: 'Completed' },
]

export default function EmptyGamePanel({ defaultGameTypeId, description }) {
  const [activeTab, setActiveTab] = useState('leaderboard')
  const [leaderboardScope, setLeaderboardScope] = useState('season')
  const [sortKey, setSortKey] = useState(() => getCookie('leaderboardSortKey') || 'ratio')
  const [sortDirection, setSortDirection] = useState(() => getCookie('leaderboardSortDir') || 'desc')
  const [historySortKey, setHistorySortKey] = useState(() => getCookie('historySortKey') || 'id')
  const [historySortDirection, setHistorySortDirection] = useState(() => getCookie('historySortDir') || 'desc')
  const { user } = useAioha()
  const normalizedUser = useMemo(() => {
    if (!user) return ''
    return user.startsWith('hive:') ? user : `hive:${user}`
  }, [user])
  const selectedType = defaultGameTypeId ?? DEFAULT_LEADERBOARD_GAME_TYPE

  const orderBy = useMemo(() => {
    const field = LEADERBOARD_FIELD_MAP[sortKey] || 'win_ratio'
    const primaryDirection =
      field === 'win_ratio'
        ? sortDirection === 'asc'
          ? 'asc_nulls_last'
          : 'desc_nulls_last'
        : field === 'player'
        ? sortDirection
        : sortDirection
    const base = [{ [field]: primaryDirection }]
    if (field !== 'win_ratio' && field !== 'player') {
      base.push({ win_ratio: 'desc_nulls_last' })
    }
    if (field !== 'player') {
      base.push({ wins: 'desc' }, { games_played: 'desc' })
    }
    return base
  }, [sortKey, sortDirection])

  const hasSelectedType = selectedType != null
  const leaderboardQuery =
    leaderboardScope === 'season' ? PLAYER_LEADERBOARD_SEASON_QUERY : PLAYER_LEADERBOARD_QUERY
  const leaderboardPaused = activeTab !== 'leaderboard' || !hasSelectedType
  const [{ data, fetching, error }] = useQuery({
    query: leaderboardQuery,
    variables: hasSelectedType
      ? {
          gameType: selectedType,
          orderBy,
          limit: 25,
        }
      : undefined,
    pause: leaderboardPaused,
    requestPolicy: 'cache-and-network',
  })

  const historyPaused = activeTab !== 'history' || !hasSelectedType || !normalizedUser
  const [{ data: historyData, fetching: historyFetching, error: historyError }] = useQuery({
    query: COMPLETED_GAMES_HISTORY_QUERY,
    variables:
      hasSelectedType && normalizedUser
        ? {
            gameType: selectedType,
            user: normalizedUser,
          }
        : undefined,
    pause: historyPaused,
    requestPolicy: 'cache-and-network',
  })

  const rows =
    data?.okinoko_iarv2_player_stats_by_type ??
    data?.okinoko_iarv2_player_stats_by_type_current_season ??
    []

  const rawHistoryRows = historyData?.okinoko_iarv2_completed_games ?? []

  // Helper functions for formatting
  const formatRatio = (value) => {
    if (value === null || value === undefined) return '–'
    const num = Number(value)
    if (Number.isNaN(num)) return '–'
    return `${(num * 100).toFixed(1)}%`
  }

  const normalizeId = (value) => (value || '').replace(/^hive:/i, '')
  const me = normalizeId(normalizedUser)
  const formatId = (value) => {
    const cleaned = normalizeId(value)
    return cleaned.length > 0 ? cleaned : '—'
  }

  const formatOutcome = (row) => {
    const winner = normalizeId(row.winner)
    const resigner = normalizeId(row.resigner)
    const timedout = normalizeId(row.timedout)
    const joiner = normalizeId(row.joined_by)

    // If someone won
    if (winner) {
      return winner === me ? 'Win' : 'Loss'
    }

    // If someone resigned
    if (resigner) {
      // If no one joined and the creator resigned, it's cancelled
      if (!joiner) {
        return 'Cancelled'
      }
      return resigner === me ? 'Loss (resigned)' : 'Win (opponent resigned)'
    }

    // If someone timed out
    if (timedout) {
      return timedout === me ? 'Loss (timeout)' : 'Win (timeout)'
    }

    // Otherwise it's a draw
    return 'Draw'
  }

  const formatOpponent = (row) => {
    const creator = normalizeId(row.creator)
    const joiner = normalizeId(row.joined_by)
    if (!normalizedUser) return formatId(joiner) || formatId(creator)
    if (creator === me) return formatId(joiner)
    if (joiner === me) return formatId(creator)
    return formatId(creator)
  }

  const formatCompletedAt = (timestamp) => {
    if (!timestamp) return '—'
    try {
      const date = new Date(timestamp)
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return '—'
    }
  }

  // Client-side sorting for history
  const historyRows = useMemo(() => {
    const sorted = [...rawHistoryRows]
    sorted.sort((a, b) => {
      let aVal, bVal

      switch (historySortKey) {
        case 'id':
          aVal = Number(a.id) || 0
          bVal = Number(b.id) || 0
          break
        case 'name':
          aVal = (a.name || `Game #${a.id}`).toLowerCase()
          bVal = (b.name || `Game #${b.id}`).toLowerCase()
          break
        case 'opponent':
          aVal = formatOpponent(a).toLowerCase()
          bVal = formatOpponent(b).toLowerCase()
          break
        case 'outcome':
          aVal = formatOutcome(a).toLowerCase()
          bVal = formatOutcome(b).toLowerCase()
          break
        case 'bet':
          aVal = Number(a.betamount) || 0
          bVal = Number(b.betamount) || 0
          break
        case 'completed':
          aVal = a.indexer_ts ? new Date(a.indexer_ts).getTime() : 0
          bVal = b.indexer_ts ? new Date(b.indexer_ts).getTime() : 0
          break
        default:
          return 0
      }

      if (aVal < bVal) return historySortDirection === 'asc' ? -1 : 1
      if (aVal > bVal) return historySortDirection === 'asc' ? 1 : -1
      return 0
    })
    return sorted
  }, [rawHistoryRows, historySortKey, historySortDirection])

  const handleSortChange = (nextKey) => {
    if (!LEADERBOARD_FIELD_MAP[nextKey]) return
    if (sortKey === nextKey) {
      const newDir = sortDirection === 'desc' ? 'asc' : 'desc'
      setSortDirection(newDir)
      setCookie('leaderboardSortDir', newDir, 30)
    } else {
      setSortKey(nextKey)
      setSortDirection('desc')
      setCookie('leaderboardSortKey', nextKey, 30)
      setCookie('leaderboardSortDir', 'desc', 30)
    }
  }

  const handleHistorySortChange = (nextKey) => {
    if (historySortKey === nextKey) {
      const newDir = historySortDirection === 'desc' ? 'asc' : 'desc'
      setHistorySortDirection(newDir)
      setCookie('historySortDir', newDir, 30)
    } else {
      setHistorySortKey(nextKey)
      setHistorySortDirection('desc')
      setCookie('historySortKey', nextKey, 30)
      setCookie('historySortDir', 'desc', 30)
    }
  }

  const descriptionParagraphs =
    description && description.trim().length > 0
      ? description
          .trim()
          .split(/\r?\n\s*\r?\n/)
          .map((text) => text.trim())
      : [
          'Select a game to view its description, rules, and any special actions you can perform.',
        ]

  const infoTab = (
    <>
      {descriptionParagraphs.map((text, index) => <p key={index}>{text}</p>)}
      <h4 className="mt-3">First Move Payment (FMP)</h4>
      <p>
        When available, FMP lets you pay a small premium to guarantee the opening move. Leave it off to join
        games normally.
      </p>
    </>
  )

  const sortable = (columns, activeKey, direction, onSort) =>
    columns.map(({ key, label, align = 'left' }) => ({
      label: <SortButton label={label} direction={activeKey === key ? direction : null} onClick={() => onSort(key)} />,
      style: { textAlign: align },
    }))

  const right = (content) => ({ content, style: { textAlign: 'right' } })

  const leaderboardTab = (
    <StatsTable
      loading={fetching}
      error={error && 'Failed to load leaderboard. Please try again.'}
      empty="No stats recorded yet for this game type."
      headers={sortable(LEADERBOARD_COLUMNS, sortKey, sortDirection, handleSortChange)}
      rows={rows.map((row) => ({
        key: `${row.player}-${row.type}`,
        cells: [
          <span className="bright">{formatId(row.player)}</span>,
          right(formatRatio(row.win_ratio)),
          ...[row.wins, row.games_played, row.active_games, row.draws, row.losses].map((count) => right(Number(count ?? 0))),
        ],
      }))}
    />
  )

  const historyTab = !user ? (
    <p className="dim">Sign in to view your recent games.</p>
  ) : (
    <StatsTable
      loading={historyFetching}
      error={historyError && 'Failed to load history. Please try again.'}
      empty="No completed games found."
      headers={sortable(HISTORY_COLUMNS, historySortKey, historySortDirection, handleHistorySortChange)}
      rows={historyRows.map((row) => ({
        key: row.id,
        cells: [
          <span className="bright">{row.name || `Game #${row.id}`}</span>,
          formatOpponent(row),
          formatOutcome(row),
          right(row.betamount ? `${(Number(row.betamount) / 1000).toFixed(3)} ${String(row.betasset ?? '').toUpperCase()}` : '—'),
          formatCompletedAt(row.indexer_ts),
        ],
      }))}
    />
  )

  return (
    <div className="fill">
      <Tabs
        tabs={[
          { id: 'leaderboard', label: 'Leaderboard' },
          { id: 'history', label: 'History' },
          { id: 'info', label: 'Game Info' },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />
      {activeTab === 'leaderboard' && (
        <>
          <Tabs
            small
            tabs={[
              { id: 'season', label: 'Current season' },
              { id: 'all', label: 'All time' },
            ]}
            activeTab={leaderboardScope}
            onChange={setLeaderboardScope}
          />
          {leaderboardTab}
        </>
      )}
      {activeTab === 'history' && historyTab}
      {activeTab === 'info' && <div className="scroll">{infoTab}</div>}
    </div>
  )
}

function StatsTable({ loading, error, empty, headers, rows }) {
  if (loading && rows.length === 0) return <Loading />
  if (error) return <Notice>{error}</Notice>
  if (rows.length === 0) return <p className="dim">{empty}</p>
  return <DataTable headers={headers} rows={rows} />
}
