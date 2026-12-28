import { useMemo, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCoins } from '@fortawesome/free-solid-svg-icons'
import Button from '../ui/Button.jsx'
import DataTable from '../ui/DataTable.jsx'
import Dropdown from '../ui/Dropdown.jsx'
import SortButton from '../ui/SortButton.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import { getCookie, setCookie } from '../../lib/cookies.js'
import BroadcastStatus from './BroadcastStatus.jsx'
import { useGorakuAction } from './gorakuActions.js'
import {
  DUMMY_ACTIVE_EVENTS_LIST, DUMMY_CLOSED_EVENTS_LIST, DUMMY_EVENTS, DUMMY_GAME_MODES, DUMMY_LEADERBOARD,
  DUMMY_PAST_SEASONS,
} from './dummyLeaderboard.js'

const BOARDS = [
  { id: 'global', label: 'Global' },
  { id: 'events', label: 'Events' },
]

const STATUSES = [
  { id: 'active', label: 'Active' },
  { id: 'closed', label: 'Closed' },
]

const SCOPES = {
  global: {
    active: [
      { key: 'season', label: 'Current Season' },
      { key: 'all', label: 'All Time' },
    ],
    closed: DUMMY_PAST_SEASONS,
  },
  events: { active: DUMMY_ACTIVE_EVENTS_LIST, closed: DUMMY_CLOSED_EVENTS_LIST },
}

const COLUMNS = [
  { key: 'player', label: 'Name' },
  { key: 'highscore', label: 'Highscore' },
  { key: 'total_points', label: 'Total' },
  { key: 'avg_points', label: 'Average', digits: 1 },
  { key: 'game_count', label: 'Games' },
]

const right = { textAlign: 'right' }

const formatNumber = (value, digits = 0) =>
  value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

function readSort() {
  const key = getCookie('yugiLeaderboardSortKey')
  return {
    key: COLUMNS.some((column) => column.key === key) ? key : 'highscore',
    direction: getCookie('yugiLeaderboardSortDir') === 'asc' ? 'asc' : 'desc',
  }
}

function Leaderboard() {
  const [board, setBoard] = useState('global')
  const [status, setStatus] = useState('active')
  const [scope, setScope] = useState('')
  const [sort, setSort] = useState(readSort)

  const scopes = SCOPES[board][status]
  const shownScope = scopes.some((option) => option.key === scope) ? scope : scopes[0].key

  const rows = useMemo(() => {
    const source = board === 'events' ? DUMMY_EVENTS : DUMMY_LEADERBOARD
    const sign = sort.direction === 'asc' ? 1 : -1
    return source
      .filter((row) => row.status === status)
      .sort((a, b) => sign * compare(a[sort.key], b[sort.key]))
  }, [board, status, sort])

  const sortBy = (key) => {
    const direction = sort.key === key && sort.direction === 'desc' ? 'asc' : 'desc'
    setSort({ key, direction })
    setCookie('yugiLeaderboardSortKey', key, 30)
    setCookie('yugiLeaderboardSortDir', direction, 30)
  }

  return (
    <section className="col gap-3">
      <div className="filter-bar">
        <Tabs small tabs={BOARDS} activeTab={board} onChange={setBoard} />
        <Tabs small tabs={STATUSES} activeTab={status} onChange={setStatus} />
        <Dropdown
          compact
          options={scopes.map(({ key, label }) => ({ value: key, label }))}
          value={shownScope}
          onChange={setScope}
        />
      </div>
      <DataTable
        headers={COLUMNS.map(({ key, label }) => ({
          label: (
            <SortButton label={label} direction={sort.key === key ? sort.direction : null} onClick={() => sortBy(key)} />
          ),
          style: key === 'player' ? undefined : right,
        }))}
        rows={rows.map((row) => ({
          key: row.player,
          cells: COLUMNS.map(({ key, digits }) =>
            key === 'player' ? row.player : { content: formatNumber(row[key], digits), style: right },
          ),
        }))}
      />
    </section>
  )
}

/** Shown before a Goraku game: insert a coin, pick the season or event, see the scores. */
export default function YugiGameLobby({ gameTypeId, onStartGame }) {
  const { user, aioha } = useAioha()
  const [mode, setMode] = useState(DUMMY_GAME_MODES[0].value)
  const { call, busy, error, needsApproval } = useGorakuAction(aioha, user)

  const insertCoin = () => call('insert_coin', { game_type: gameTypeId, game_mode: mode }, () => onStartGame())

  return (
    <div className="lobby">
      <div className="lobby__start">
        <Dropdown options={DUMMY_GAME_MODES} value={mode} onChange={setMode} placeholder="Season / Event" />
        <Button variant="primary" onClick={insertCoin} disabled={busy}>
          <FontAwesomeIcon icon={faCoins} /> {busy ? 'Inserting...' : 'Insert Coin'}
        </Button>
      </div>
      <BroadcastStatus error={error} needsApproval={needsApproval} />
      <Leaderboard />
    </div>
  )
}
