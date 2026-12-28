import { createContext } from 'preact'
import { useContext, useEffect, useMemo, useState } from 'preact/hooks'
import { blockId, blockTime, fetchLatestBlocks } from '../../../lib/blocksApi.js'
import { BLOCKISSUE_AUTOMATIC_MODE, BLOCKISSUE_FORCE_STALE } from '../../../lib/maintenanceConfig.js'

const POLL_MS = 15_000
const STALE_AFTER_MS = 15 * 60 * 1000

const ChainHeadContext = createContext({ height: null, isStale: false })

/** Latest L2 block, shared by the top bar and the block-production warning. */
export function ChainHeadProvider({ children }) {
  const [head, setHead] = useState({ height: null, time: null })

  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      try {
        const [latest] = await fetchLatestBlocks(1)
        if (!cancelled && latest) setHead({ height: blockId(latest), time: blockTime(latest) })
      } catch {
        // An unreachable backend says nothing about block production: do not warn.
        if (!cancelled) setHead((prev) => ({ ...prev, time: null }))
      }
    }
    poll()
    const id = setInterval(poll, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const value = useMemo(() => {
    const isOld = head.time ? Date.now() - head.time.getTime() >= STALE_AFTER_MS : false
    return {
      height: head.height,
      isStale: BLOCKISSUE_AUTOMATIC_MODE && (BLOCKISSUE_FORCE_STALE || isOld),
    }
  }, [head])

  return <ChainHeadContext.Provider value={value}>{children}</ChainHeadContext.Provider>
}

export const useChainHead = () => useContext(ChainHeadContext)
