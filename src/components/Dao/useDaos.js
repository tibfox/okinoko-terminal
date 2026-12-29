import { useEffect, useMemo } from 'preact/hooks'
import { useQuery } from '@urql/preact'
import { DAO_CONTRACT } from '../../data/contracts'
import { DAOS_QUERY } from '../../data/dao_gql.js'
import { buildDaos } from '../../lib/dao/model.js'

const REFRESH_MS = 20_000

/** All DAOs, kept up to date. `user` is with or without hive:. */
export default function useDaos(user, { pause = false } = {}) {
  const me = user ? `hive:${user.replace(/^hive:/, '')}` : null
  const isPaused = pause || !DAO_CONTRACT
  const [{ data, error }, refetch] = useQuery({
    query: DAOS_QUERY,
    variables: { contract: DAO_CONTRACT?.vscId ?? '' },
    pause: isPaused,
    requestPolicy: 'cache-and-network',
  })

  useEffect(() => {
    if (isPaused) return undefined
    const id = setInterval(() => document.hidden || refetch({ requestPolicy: 'network-only' }), REFRESH_MS)
    return () => clearInterval(id)
  }, [isPaused, refetch])

  const daos = useMemo(() => buildDaos(data, me), [data, me])
  return { daos, isLoading: !data && !error, error, reload: () => refetch({ requestPolicy: 'network-only' }) }
}
