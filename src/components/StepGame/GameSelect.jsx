
// GameSelect.jsx
import { useState, useEffect, useMemo, useRef } from 'preact/hooks'
import { useQuery } from '@urql/preact'
import Switch from '../ui/Switch.jsx'

import DataTable from '../ui/DataTable.jsx'
import Dropdown from '../ui/Dropdown.jsx'
import Loading from '../ui/Loading.jsx'
import Notice from '../ui/Notice.jsx'
import SortButton from '../ui/SortButton.jsx'
import TextField from '../ui/TextField.jsx'
import { LOBBY_QUERY, ACTIVE_GAMES_FOR_PLAYER_QUERY } from '../../data/inarow_gql.js'
import { useAccountBalances } from '../terminal/providers/AccountBalanceProvider.jsx'
import { useAssetSymbols } from '../terminal/providers/NetworkTypeProvider.jsx'
import GamblingInfoIcon from '../common/GamblingInfoIcon.jsx'
import { typeNameFromId, deriveGameTypeId } from './gameTypes.js'
import { Tabs } from '../ui/Tabs.jsx'
import { useLobbySubscription } from './providers/LobbySubscriptionProvider.jsx'
import { getCookie, setCookie } from '../../lib/cookies.js'

const ensureHiveAddress = (value) =>
  !value ? null : value.startsWith('hive:') ? value : `hive:${value}`
const toNumericVar = (value) =>
  value === null || value === undefined ? null : value.toString()
const normalizeAmount = (value) => {
  if (value === null || value === undefined) return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num / 1000
}

const readSort = (name, fallbackKey) => ({
  key: getCookie(`${name}SortKey`) || fallbackKey,
  dir: getCookie(`${name}SortDir`) || 'asc',
})

export default function GameSelect({ user, fn, onGameSelected, params, setParams }) {
  const assetSymbols = useAssetSymbols()

  const [newGames, setNewGames] = useState([])
  const [continueGames, setContinueGames] = useState([])
  const [fmpActive, setPfmActive] = useState(false)

  // Sort state for lobby and continue tables with cookie persistence
  const [lobbySort, setLobbySort] = useState(() => readSort('lobby', 'creator'))
  const [continueSort, setContinueSort] = useState(() => readSort('continue', 'nextTurn'))
  const normalizedUser = useMemo(() => ensureHiveAddress(user), [user])
  const gameTypeId = useMemo(() => deriveGameTypeId(fn?.name), [fn])
  const normalizedGameType = gameTypeId != null ? Number(gameTypeId) : null
  const isMyTurn = (game) => Boolean(game.opponent && normalizedUser && game.nextTurnPlayer === normalizedUser)
  const lobbyReadyRef = useRef(false)
  const activeReadyRef = useRef(false)
  const { updateCounter } = useLobbySubscription()

  const [lobbyResult, reexecuteLobby] = useQuery({
    query: LOBBY_QUERY,
    pause: !gameTypeId,
    requestPolicy: 'network-only',
    variables:
      gameTypeId !== null && gameTypeId !== undefined
        ? { gameType: toNumericVar(gameTypeId) }
        : undefined,
  })
  const [activeResult, reexecuteActive] = useQuery({
    query: ACTIVE_GAMES_FOR_PLAYER_QUERY,
    pause: !gameTypeId || !normalizedUser,
    requestPolicy: 'network-only',
    variables:
      gameTypeId !== null &&
      gameTypeId !== undefined &&
      normalizedUser
        ? { user: normalizedUser, gameType: toNumericVar(gameTypeId) }
        : undefined,
  })
  const {
    data: lobbyData,
    fetching: lobbyFetching,
    error: lobbyError,
  } = lobbyResult
  const {
    data: activeData,
    fetching: activeFetching,
    error: activeError,
  } = activeResult

  // Re-execute queries when lobby subscription updates
  useEffect(() => {
    if (updateCounter > 0) {
      if (reexecuteLobby && lobbyReadyRef.current) {
        reexecuteLobby({ requestPolicy: 'network-only' })
      }
      if (reexecuteActive && activeReadyRef.current) {
        reexecuteActive({ requestPolicy: 'network-only' })
      }
    }
  }, [updateCounter, reexecuteLobby, reexecuteActive])

  // UI mode: create | continue | join
  const [view, setView] = useState('continue')

  const { balances: accountBalances } = useAccountBalances()
  const balances = useMemo(() => {
    if (!accountBalances) return { hive: 0, hbd: 0 }
    return {
      hive: Number(accountBalances.hive ?? 0) / 1000,
      hbd: Number(accountBalances.hbd ?? 0) / 1000,
    }
  }, [accountBalances])

  useEffect(() => {
    if (!gameTypeId) {
      setNewGames([])
      return
    }
    const rows = (lobbyData?.okinoko_iarv2_waiting_for_join ?? []).filter((row) => {
      if (normalizedGameType != null && Number(row.type) !== normalizedGameType) {
        return false
      }
      if (normalizedUser && row.creator === normalizedUser) {
        return false
      }
      return true
    })
    const nextGames = rows.map((row) => ({
      id: row.id,
      name: row.name,
      creator: row.creator,
      bet: normalizeAmount(row.betamount),
      asset: row.betasset,
      firstMovePurchase: normalizeAmount(row.fmcosts),
      type: typeNameFromId(row.type),
      playerX: row.creator,
      playerY: null,
      opponent: null,
      nextTurnPlayer: row.creator,
      turn: '1',
      state: 'waiting',
      moveType: 'm',
      board: null,
      lastMoveMinutesAgo: 0,
      lastMoveOn: row.created_block ?? null,
    }))
    setNewGames(nextGames)
  }, [lobbyData, gameTypeId])

  useEffect(() => {
    if (!gameTypeId || !normalizedUser) {
      setContinueGames([])
      return
    }
    const rows = (activeData?.okinoko_iarv2_active_with_turn ?? []).filter((row) =>
      normalizedGameType == null ? true : Number(row.type) === normalizedGameType,
    )
    const nextGames = rows
      .filter((row) =>
        normalizedUser ? row.creator === normalizedUser || row.joiner === normalizedUser : true,
      )
      .map((row) => {
      const playerX = row.x_player
      const playerY = row.o_player
      let opponent = null
      if (normalizedUser) {
        if (normalizedUser === row.creator) {
          opponent = row.joiner || null
        } else if (normalizedUser === row.joiner) {
          opponent = row.creator || null
        } else {
          opponent = row.creator || row.joiner
        }
      } else {
        opponent = row.creator || row.joiner
      }
      const nextTurnPlayer = row.next_turn_player
      const moveType = row.movetype || 'm'

      // Calculate lastMoveMinutesAgo from indexer_ts
      let lastMoveMinutesAgo = 0
      if (row.indexer_ts) {
        const lastMoveDate = new Date(row.indexer_ts)
        const now = new Date()
        const diffMs = now - lastMoveDate
        lastMoveMinutesAgo = Math.floor(diffMs / (1000 * 60))
      }

      return {
        id: row.id,
        name: row.name,
        creator: row.creator,
        opponent,
        playerX,
        playerY,
        bet: normalizeAmount(row.betamount),
        asset: row.betasset,
        firstMovePurchase: normalizeAmount(row.fmc),
        type: typeNameFromId(row.type),
        turn: nextTurnPlayer === playerX ? '1' : '2',
        nextTurnPlayer,
        moveType,
        state: moveType || 'play',
        board: null,
        lastMoveBy: row.last_move_by,
        lastMoveMinutesAgo,
        lastMoveTimestamp: row.indexer_ts || null,
      }
    })
    setContinueGames(nextGames)
  }, [activeData, gameTypeId, normalizedUser])

  const [hasLobbyLoaded, setHasLobbyLoaded] = useState(false)
  const [hasActiveLoaded, setHasActiveLoaded] = useState(false)
  const [hasAutoSwitched, setHasAutoSwitched] = useState(false)
  useEffect(() => {
    setHasLobbyLoaded(false)
    setHasAutoSwitched(false)  // Reset auto-switch when game type changes
  }, [gameTypeId])
  useEffect(() => {
    setHasActiveLoaded(false)
  }, [gameTypeId, normalizedUser])
  useEffect(() => {
    if (!hasLobbyLoaded && lobbyData && !lobbyFetching) {
      setHasLobbyLoaded(true)
    }
    lobbyReadyRef.current = Boolean(lobbyData) && !lobbyFetching
  }, [hasLobbyLoaded, lobbyData, lobbyFetching])
  useEffect(() => {
    if (!hasActiveLoaded && activeData && !activeFetching) {
      setHasActiveLoaded(true)
    }
    activeReadyRef.current = Boolean(activeData) && !activeFetching
  }, [hasActiveLoaded, activeData, activeFetching])
  const lobbyLoading = !hasLobbyLoaded && Boolean(gameTypeId && lobbyFetching)
  const activeLoading = !hasActiveLoaded && Boolean(gameTypeId && normalizedUser && activeFetching)

  // Auto-switch tabs when user has no running games
  // Only runs once when both lobby and active data have loaded
  useEffect(() => {
    if (hasAutoSwitched || !hasActiveLoaded || !hasLobbyLoaded) return
    // Only auto-switch if we're on the default continue view
    if (view !== 'continue') return
    if (continueGames.length === 0) {
      if (newGames.length > 0) {
        setView('g_join')
      } else {
        setView('create')
        // Set params and trigger onGameSelected when auto-switching to create
        setParams((prev) => ({
          __gameAction: 'g_create',
          __gameId: null,
          __gameCreateType:
            gameTypeId != null
              ? String(gameTypeId)
              : prev?.__gameCreateType ?? '',
        }))
        onGameSelected?.(null, 'g_create')
      }
      setHasAutoSwitched(true)
    }
  }, [hasAutoSwitched, hasActiveLoaded, hasLobbyLoaded, continueGames.length, newGames.length, gameTypeId, setParams, onGameSelected, view])

  useEffect(() => {
    if (gameTypeId == null) {
      return
    }
    setParams((prev = {}) => {
      const nextType = String(gameTypeId)
      if (prev.__gameCreateType === nextType) {
        return prev
      }
      return {
        ...prev,
        __gameCreateType: nextType,
      }
    })
  }, [gameTypeId, setParams])

  const saveSort = (name, setSort) => (key) =>
    setSort((prev) => {
      const next = { key, dir: prev.key === key && prev.dir === 'desc' ? 'asc' : 'desc' }
      setCookie(`${name}SortKey`, next.key, 30)
      setCookie(`${name}SortDir`, next.dir, 30)
      return next
    })

  const current = params["__gameCreateBet"] ?? { amount: '', asset: 'HIVE' }
  const fmpAmount = params["__gameCreateFmp"] ?? 0

  const available =
    current.asset === 'HIVE' ? balances.hive : balances.hbd

  const parsed = parseFloat(String(current.amount || '').replace(',', '.'))
  const exceeds = !isNaN(parsed) && parsed > available
  const betDefined = !Number.isNaN(parsed) && parsed > 0
  const fmpParsed = parseFloat(String(fmpAmount || '').replace(',', '.'))
  const fmpInvalid = fmpActive && (isNaN(fmpParsed) || fmpParsed <= 0)

  useEffect(() => {
    if (betDefined || !fmpActive) {
      return
    }
    setPfmActive(false)
    setParams(prev => ({
      ...prev,
      __gameFmpEnabled: false
    }))
  }, [betDefined, fmpActive, setParams])


  const onAmountChange = (e) => {
    let val = e.target.value.replace(',', '.')

    // allow 0–3 decimals, or empty
    if (/^\d*([.]\d{0,3})?$/.test(val) || val === '') {
      setParams(prev => ({
        ...prev,
        __gameCreateBet: { ...current, amount: val }
      }))
    }
  }

  const onFmpAmountChange = (e) => {
    let val = e.target.value.replace(',', '.')

    // allow 0–3 decimals, or empty
    if (/^\d*([.]\d{0,3})?$/.test(val) || val === '') {
      setParams(prev => ({
        ...prev,
        __gameCreateFmp: val
      }))
    }
  }

  const onAmountBlur = (e) => {
    const val = parseFloat(String(e.target.value).replace(',', '.'))
    if (!isNaN(val)) {
      setParams(prev => ({
        ...prev,
        __gameCreateBet: { ...current, amount: val.toFixed(3) }
      }))
    }
  }


  const onFmpAmountBlur = (e) => {
    const val = parseFloat(String(e.target.value).replace(',', '.'))
    if (!isNaN(val)) {
      setParams(prev => ({
        ...prev,
        __gameCreateFmp: val.toFixed(3)
      }))
    }
  }

  const openView = (nextView) => {
    setView(nextView)
    if (nextView === 'create') {
      setParams((prev) => ({
        __gameAction: 'g_create',
        __gameId: null,
        __gameCreateType: gameTypeId != null ? String(gameTypeId) : prev?.__gameCreateType ?? '',
      }))
      onGameSelected?.(null, 'g_create')
      return
    }
    setParams({ __gameAction: nextView === 'g_join' ? 'g_join' : null, __gameId: null })
    onGameSelected?.(null, null)
    const reload = nextView === 'g_join' ? reexecuteLobby : reexecuteActive
    reload?.({ requestPolicy: 'network-only' })
  }

  return (
    <div className="fill">
      <Tabs
        tabs={[
          { id: 'continue', label: 'Continue' },
          { id: 'g_join', label: 'Lobby' },
          { id: 'create', label: 'Create' },
        ]}
        activeTab={view}
        onChange={openView}
      />

      {view === 'create' && (
        <div className="form scroll">
          <TextField
            label="Name (optional)"
            placeholder="My game"
            value={params.__gameCreateName}
            onChange={(e) => setParams((prev) => ({ ...prev, __gameCreateName: e.target.value }))}
          />
          <div className="flex wrap items-center gap-2">
            <TextField
              className="grow"
              inputMode="decimal"
              placeholder="0.000"
              label="Bet (optional)"
              value={current.amount}
              invalid={exceeds}
              onChange={onAmountChange}
              onBlur={onAmountBlur}
            />
            <Dropdown
              compact
              options={[
                { value: 'HIVE', label: assetSymbols.HIVE },
                { value: 'HBD', label: assetSymbols.HBD },
              ]}
              value={current.asset}
              onChange={(asset) => setParams((prev) => ({ ...prev, __gameCreateBet: { ...current, asset } }))}
            />
            <GamblingInfoIcon context="game" />
          </div>
          <span className={exceeds ? 'err' : 'dim'}>
            Available: {available.toFixed(3)} {current.asset === 'HBD' ? assetSymbols.HBD : assetSymbols.HIVE}
          </span>
          {betDefined && (
            <Switch
              name="Let the other player buy the first move?"
              checked={fmpActive}
              onChange={(enabled) => {
                setPfmActive(enabled)
                setParams((prev) => ({ ...prev, __gameFmpEnabled: enabled }))
              }}
            />
          )}
          {betDefined && fmpActive && (
            <>
              <TextField
                inputMode="decimal"
                placeholder="0.000"
                label="First move price"
                value={fmpAmount}
                invalid={fmpInvalid}
                onChange={onFmpAmountChange}
                onBlur={onFmpAmountBlur}
              />
              <span className="dim">You receive this amount in return for the first move.</span>
            </>
          )}
        </div>
      )}

      {view === 'continue' && (
        <GameTable
          games={continueGames}
          loading={activeLoading && 'Loading active games...'}
          error={activeError && 'Failed to load active games.'}
          empty="No ongoing games for you yet."
          sort={continueSort}
          onSort={saveSort('continue', setContinueSort)}
          selectedId={params.__gameId}
          onSelect={(game) => onGameSelected?.(game, 'continue')}
          columns={[
            {
              key: 'nextTurn',
              label: 'Next turn',
              // My own turn first, then by name.
              value: (game) => (isMyTurn(game) ? '' : stripHivePrefix(game.nextTurnPlayer)),
              render: (game) => (!game.opponent ? '-' : isMyTurn(game) ? <b>&gt; Your turn</b> : 'Opponent'),
            },
            {
              key: 'opponent',
              label: 'Opponent',
              value: (game) => stripHivePrefix(game.opponent),
              render: (game) => stripHivePrefix(game.opponent) || 'nobody joined yet',
            },
            BET_COLUMN,
          ]}
        />
      )}

      {view === 'g_join' && (
        <GameTable
          games={newGames}
          loading={lobbyLoading && 'Loading lobby games...'}
          error={lobbyError && 'Failed to load lobby games.'}
          empty="No games available to join right now."
          sort={lobbySort}
          onSort={saveSort('lobby', setLobbySort)}
          selectedId={params.__gameId}
          onSelect={(game) => onGameSelected?.(game, 'g_join')}
          columns={[
            {
              key: 'creator',
              label: 'Creator',
              value: (game) => stripHivePrefix(game.creator),
              render: (game) => stripHivePrefix(game.creator),
            },
            BET_COLUMN,
          ]}
        />
      )}
    </div>
  )
}

const stripHivePrefix = (account) => account?.replace(/^hive:/, '') ?? ''

const BET_COLUMN = {
  key: 'bet',
  label: 'Bet',
  align: 'right',
  value: (game) => Number(game.bet) || 0,
  render: (game) => (Number(game.bet) > 0 ? `${Number(game.bet).toFixed(3)} ${String(game.asset ?? '').toUpperCase()}` : '-'),
}

function GameTable({ games, columns, loading, error, empty, sort, onSort, selectedId, onSelect }) {
  const sorted = useMemo(() => {
    const column = columns.find(({ key }) => key === sort.key) ?? columns[0]
    const direction = sort.dir === 'asc' ? 1 : -1
    return [...games].sort((a, b) => {
      const x = column.value(a)
      const y = column.value(b)
      const order = typeof x === 'number' ? x - y : x.toLowerCase().localeCompare(y.toLowerCase())
      return order * direction
    })
  }, [games, sort])

  if (loading) return <Loading>{loading}</Loading>
  if (error) return <Notice>{error}</Notice>
  if (games.length === 0) return <p className="dim">{empty}</p>

  return (
    <DataTable
      headers={columns.map(({ key, label, align }) => ({
        label: <SortButton label={label} direction={sort.key === key ? sort.dir : null} onClick={() => onSort(key)} />,
        style: { textAlign: align },
      }))}
      rows={sorted.map((game) => ({
        key: game.id,
        selected: game.id === selectedId,
        onClick: () => onSelect(game),
        cells: columns.map(({ render, align }) => ({ content: render(game), style: { textAlign: align } })),
      }))}
    />
  )
}
