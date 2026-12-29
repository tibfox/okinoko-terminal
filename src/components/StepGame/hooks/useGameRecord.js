import { useEffect, useMemo } from 'preact/hooks'
import { useQuery } from '@urql/preact'
import { GAME_MOVES_QUERY } from '../../../data/inarow_gql.js'
import { playBeep } from '../../../lib/beep.js'
import { useGameSubscription } from '../providers/GameSubscriptionProvider.jsx'
import { daysSinceActivity, describeEnding } from '../utils/boardState.js'
import { useGamePendingTransaction } from './useGamePendingTransaction.js'

const toFullAccount = (user) => (user ? (user.startsWith('hive:') ? user : `hive:${user}`) : null)

/** Everything recorded on chain for one game, refreshed when a new event arrives. */
export function useGameEvents(game) {
  const gameId = game?.id != null ? String(game.id) : null
  const { updateCounter } = useGameSubscription()
  const [result, refetch] = useQuery({
    query: GAME_MOVES_QUERY,
    pause: !gameId,
    variables: gameId ? { gameId } : undefined,
    requestPolicy: 'cache-and-network',
  })

  useEffect(() => {
    if (updateCounter > 0) refetch({ requestPolicy: 'network-only' })
  }, [updateCounter, refetch])

  return result
}

/** The events plus what they mean for `user`. */
export function useGameRecord(game, user) {
  const { data } = useGameEvents(game)
  const { hasPendingTx } = useGamePendingTransaction(game?.id)
  const me = toFullAccount(user)

  useEffect(() => {
    if (game?.id != null) playBeep(800, 25, 'square')
  }, [game?.id])

  const ending = useMemo(() => (me ? describeEnding(data?.terminal_events?.[0], me) : null), [data, me])

  return { data, me, ending, hasPendingTx, idleDays: daysSinceActivity(data, game?.lastMoveMinutesAgo) }
}
