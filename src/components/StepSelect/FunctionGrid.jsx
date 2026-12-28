import { useMemo, useEffect, useContext, useState, useCallback } from 'preact/hooks'
import { createContext } from 'preact'
import { useQuery, gql, useSubscription } from '@urql/preact'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faDice,
  faTerminal,
  faHashtag,
  faCircleDot,
  faTableCells,
  faTableCellsLarge,
  faArrowUp,
  faDragon,
  faCubes,
} from '@fortawesome/free-solid-svg-icons'

// Map icon names from contracts.json to actual FontAwesome icons
const iconMap = {
  faHashtag,
  faCircleDot,
  faTableCells,
  faTableCellsLarge,
  faDice,
  faArrowUp,
  faDragon,
  faCubes,
}
import { useAioha } from '@aioha/react-ui'
import Group from '../ui/Group.jsx'
import { deriveGameTypeId } from '../StepGame/gameTypes.js'
import { playBeep } from '../../lib/beep.js'
import { IAR_EVENTS_LIVE_SUBSCRIPTION, MAX_BLOCK_HEIGHT_QUERY } from '../../data/inarow_gql.js'
import { TransactionContext } from '../../transactions/context.js'

// Cookie helpers for game group collapse state
const getGameGroupCollapseFromCookie = () => {
  if (typeof document === 'undefined') return {}
  const match = (document.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('gameGroupCollapse='))
  if (!match) return {}
  try {
    return JSON.parse(decodeURIComponent(match.split('=')[1] || '{}'))
  } catch {
    return {}
  }
}

// Context for sharing IAR2 event subscription across all game buttons
const IarEventsContext = createContext(null)

// Provider component that manages a single subscription for all game buttons
function IarEventsProvider({ children }) {
  const [updateCounter, setUpdateCounter] = useState(0)
  const [startBlock, setStartBlock] = useState(null)
  const lastEventRef = { current: null }

  const [{ data: blockData }] = useQuery({
    query: MAX_BLOCK_HEIGHT_QUERY,
    requestPolicy: 'network-only',
  })

  useEffect(() => {
    if (blockData?.okinoko_iarv2_all_events?.[0]?.indexer_block_height) {
      const currentBlock = blockData.okinoko_iarv2_all_events[0].indexer_block_height
      setStartBlock(currentBlock)
    }
  }, [blockData])

  const [iarResult] = useSubscription({
    query: IAR_EVENTS_LIVE_SUBSCRIPTION,
    variables: startBlock ? { fromBlock: startBlock } : undefined,
    pause: !startBlock,
  })

  useEffect(() => {
    if (iarResult.data) {
      const events = iarResult.data?.okinoko_iarv2_all_events_stream
      if (events && events.length > 0) {
        const latestEvent = events[events.length - 1]
        const eventKey = `${latestEvent.event_type}-${latestEvent.id}-${latestEvent.indexer_block_height}`
        if (lastEventRef.current !== eventKey) {
          lastEventRef.current = eventKey
          setUpdateCounter((prev) => prev + 1)
        }
      }
    }
  }, [iarResult.data])

  return (
    <IarEventsContext.Provider value={updateCounter}>
      {children}
    </IarEventsContext.Provider>
  )
}

function useIarEvents() {
  return useContext(IarEventsContext)
}

const GAME_COUNTS_QUERY = gql`
  query GameCounts($gameType: numeric!, $user: String!) {
    lobby: okinoko_iarv2_waiting_for_join_aggregate(
      where: {
        type: { _eq: $gameType }
        creator: { _neq: $user }
      }
    ) {
      aggregate {
        count
      }
    }
    active: okinoko_iarv2_active_with_turn_aggregate(
      where: {
        type: { _eq: $gameType }
        _or: [{ creator: { _eq: $user } }, { joiner: { _eq: $user } }]
      }
    ) {
      aggregate {
        count
      }
    }
    myTurn: okinoko_iarv2_active_with_turn(
      where: {
        type: { _eq: $gameType }
        next_turn_player: { _eq: $user }
        joiner: { _is_null: false }
      }
    ) {
      id
    }
  }
`

function FunctionGridInner({ selectedContract, fnName, setFnName }) {
  const { user } = useAioha()
  const normalizedUser = useMemo(() => {
    const u = (user || '').replace(/^hive:/i, '').toLowerCase()
    return u ? `hive:${u}` : ''
  }, [user])

  const [groupCollapse, setGroupCollapse] = useState(getGameGroupCollapseFromCookie)

  // Save group collapse state to cookie
  useEffect(() => {
    if (typeof document === 'undefined') return
    document.cookie = `gameGroupCollapse=${encodeURIComponent(JSON.stringify(groupCollapse))}; path=/; max-age=${60 * 60 * 24 * 30}`
  }, [groupCollapse])

  const toggleGroupCollapse = useCallback((groupKey) => {
    setGroupCollapse((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }))
  }, [])

  const grouped = useMemo(() => {
    const fns = (selectedContract?.functions || []).filter(fn => !fn.hidden)
    const groups = []
    fns.forEach((fn) => {
      const key = (fn.groupHeader || '').trim()
      let group = groups.find((g) => g.key === key)
      if (!group) {
        group = { key, label: key || null, items: [] }
        groups.push(group)
      }
      group.items.push(fn)
    })
    return groups
  }, [selectedContract])

  const isGoraku = selectedContract?.name?.toLowerCase().includes('goraku')

  const renderTiles = (fns) =>
    fns.map((fn) => {
      const isGame = fn.parse === 'game'
      const gameTypeId = isGame ? deriveGameTypeId(fn.name) : null

      return (
        <FunctionTile
          key={fn.name}
          fn={fn}
          fnName={fnName}
          setFnName={setFnName}
          gameTypeId={gameTypeId}
          user={normalizedUser}
          isGoraku={isGoraku}
        />
      )
    })

  if (grouped.every((group) => !group.label)) {
    return <div className="tiles">{renderTiles(grouped.flatMap((group) => group.items))}</div>
  }

  return (
    <div className="col gap-3">
      {grouped.map((group) => {
        const key = group.key || 'default'
        return (
          <Group
            key={key}
            title={group.label ?? 'Other'}
            count={group.items.length}
            collapsed={groupCollapse[key]}
            onToggle={() => toggleGroupCollapse(key)}
          >
            <div className="tiles">{renderTiles(group.items)}</div>
          </Group>
        )
      })}
    </div>
  )
}

export default function FunctionGrid(props) {
  return (
    <IarEventsProvider>
      <FunctionGridInner {...props} />
    </IarEventsProvider>
  )
}

function FunctionTile({ fn, fnName, setFnName, gameTypeId, user, isGoraku }) {
  const isGame = fn.parse === 'game'
  const isSelected = fnName === fn.name

  const iarEventCounter = useIarEvents()
  const { state: txState } = useContext(TransactionContext)

  const [{ data }, reexecuteQuery] = useQuery({
    query: GAME_COUNTS_QUERY,
    variables: gameTypeId && user ? { gameType: gameTypeId.toString(), user } : undefined,
    pause: !isGame || !gameTypeId || !user,
    requestPolicy: 'cache-and-network',
  })

  useEffect(() => {
    if (iarEventCounter > 0 && isGame && gameTypeId && user) {
      reexecuteQuery({ requestPolicy: 'network-only' })
    }
  }, [iarEventCounter, isGame, gameTypeId, user, reexecuteQuery])

  const lobbyCount = data?.lobby?.aggregate?.count ?? 0
  const activeCount = data?.active?.aggregate?.count ?? 0

  const myTurnCount = useMemo(() => {
    const myTurnGames = data?.myTurn || []
    if (myTurnGames.length === 0) return 0

    const pendingMoveGameIds = new Set()
    if (txState?.queue) {
      txState.queue.forEach(tx => {
        if (tx.status === 'pending' && tx.action && tx.action.toLowerCase().includes('move')) {
          const payload = tx.payload || ''
          const gameId = payload.split('|')[0]
          if (gameId) {
            pendingMoveGameIds.add(Number(gameId))
          }
        }
      })
    }

    const gamesWithoutPendingMoves = myTurnGames.filter(game =>
      !pendingMoveGameIds.has(game.id)
    )

    return gamesWithoutPendingMoves.length
  }, [data?.myTurn, txState?.queue])

  const showsCounts = isGame && !isGoraku

  return (
    <button
      type="button"
      className="tile"
      aria-pressed={isSelected}
      onClick={() => {
        playBeep(500, 25, 'square')
        setFnName(fn.name)
      }}
    >
      <span className="tile__glyph" aria-hidden="true">
        <FontAwesomeIcon icon={isGame ? (iconMap[fn.icon] ?? faDice) : faTerminal} />
      </span>
      <span className="tile__name">{fn.friendlyName}</span>
      {showsCounts && (
        <span className="tile__note">
          {myTurnCount > 0 && <span className="tile__alert">Your turn: {myTurnCount}<br /></span>}
          {activeCount} active, {lobbyCount} open
        </span>
      )}
    </button>
  )
}
