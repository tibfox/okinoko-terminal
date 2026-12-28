import { useState, useEffect, useMemo } from 'preact/hooks'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faSpinner, faArrowRight, faArrowLeft, faFire, faHammer, faRocket, faPause, faPlay, faUserShield, faHandshake } from '@fortawesome/free-solid-svg-icons'
import { shortAccount } from '../../lib/accounts.js'
import DataTable from '../ui/DataTable.jsx'

function classifyEvent(evt, userAccount) {
  switch (evt._type) {
    case 'init':
      return { type: 'Init', icon: faRocket, color: 'var(--info)' }
    case 'pause':
      return { type: 'Pause', icon: faPause, color: 'var(--warn)' }
    case 'unpause':
      return { type: 'Unpause', icon: faPlay, color: 'var(--ok)' }
    case 'owner_change':
      return { type: 'Owner Change', icon: faUserShield, color: 'var(--alt)' }
    case 'approval':
      return { type: 'Approval', icon: faHandshake, color: 'var(--info)' }
    case 'transfer': {
      if (evt.from === '') return { type: 'Mint', icon: faHammer, color: 'var(--warn)' }
      if (evt.to === '') return { type: 'Burn', icon: faFire, color: 'var(--err)' }
      if (evt.to === userAccount) return { type: 'Received', icon: faArrowLeft, color: 'var(--ok)' }
      if (evt.from === userAccount) return { type: 'Sent', icon: faArrowRight, color: 'var(--err)' }
      return { type: 'Transfer', icon: faArrowRight, color: 'var(--dim)' }
    }
    default:
      return { type: evt._type, icon: faArrowRight, color: 'var(--dim)' }
  }
}

function getEventDetail(evt) {
  switch (evt._type) {
    case 'init':
      return `${evt.name} (${evt.symbol})`
    case 'pause':
    case 'unpause':
      return `by ${shortAccount(evt.by)}`
    case 'owner_change':
      return `${shortAccount(evt.previous_owner)} → ${shortAccount(evt.new_owner)}`
    case 'approval':
      return `${shortAccount(evt.account)} → ${shortAccount(evt.operator)}: ${evt.approved}`
    case 'transfer': {
      const from = evt.from === '' ? 'Mint' : shortAccount(evt.from)
      const to = evt.to === '' ? 'Burn' : shortAccount(evt.to)
      return `${from} → ${to}`
    }
    default:
      return '-'
  }
}

function getEventExtra(evt) {
  if (evt._type === 'transfer') return `#${evt.token_id} ×${evt.value}`
  return ''
}

function formatTime(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function isUserRelated(evt, userAccount) {
  if (!userAccount) return true
  switch (evt._type) {
    case 'transfer':
      return evt.from === userAccount || evt.to === userAccount
    case 'approval':
      return evt.account === userAccount || evt.operator === userAccount
    case 'owner_change':
      return evt.previous_owner === userAccount || evt.new_owner === userAccount
    case 'pause':
    case 'unpause':
      return evt.by === userAccount
    case 'init':
      return evt.owner === userAccount
    default:
      return true
  }
}

async function fetchAllEvents(hasuraHttp, contractId) {
  const queries = [
    {
      type: 'transfer',
      query: `query($id: String!) {
        magi_nft_all_transfers(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 100
        ) { operator from to token_id value indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_all_transfers || [],
    },
    {
      type: 'init',
      query: `query($id: String!) {
        magi_nft_init_events(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 10
        ) { owner name symbol base_uri indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_init_events || [],
    },
    {
      type: 'pause',
      query: `query($id: String!) {
        magi_nft_paused_events(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 20
        ) { by indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_paused_events || [],
    },
    {
      type: 'unpause',
      query: `query($id: String!) {
        magi_nft_unpaused_events(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 20
        ) { by indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_unpaused_events || [],
    },
    {
      type: 'owner_change',
      query: `query($id: String!) {
        magi_nft_owner_change_events(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 20
        ) { previous_owner new_owner indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_owner_change_events || [],
    },
    {
      type: 'approval',
      query: `query($id: String!) {
        magi_nft_approval_events(
          where: { indexer_contract_id: { _eq: $id } }
          order_by: { indexer_block_height: desc }
          limit: 50
        ) { account operator approved indexer_block_height indexer_ts }
      }`,
      extract: (d) => d?.data?.magi_nft_approval_events || [],
    },
  ]

  const results = await Promise.all(
    queries.map(async (q) => {
      try {
        const res = await fetch(hasuraHttp, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q.query, variables: { id: contractId } }),
        })
        const data = await res.json()
        return q.extract(data).map((row) => ({ ...row, _type: q.type }))
      } catch {
        return []
      }
    }),
  )

  return results.flat().sort((a, b) => b.indexer_block_height - a.indexer_block_height)
}

export default function NftHistoryPopup({ contractId, collectionInfo, hasuraHttp, userAccount }) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [onlyMe, setOnlyMe] = useState(true)

  const filtered = useMemo(() => {
    if (!onlyMe || !userAccount) return events
    return events.filter((evt) => isUserRelated(evt, userAccount))
  }, [events, onlyMe, userAccount])

  useEffect(() => {
    if (!hasuraHttp || !contractId) return
    setLoading(true)
    fetchAllEvents(hasuraHttp, contractId)
      .then((all) => setEvents(all))
      .catch((err) => setError(err.message || 'Failed to fetch history'))
      .finally(() => setLoading(false))
  }, [hasuraHttp, contractId])

  if (loading) {
    return (
      <p className="text" style={{ padding: '8px 2px' }}>
        <FontAwesomeIcon icon={faSpinner} spin className="mr-1" />
        Loading history...
      </p>
    )
  }
  if (error) return <p className="err" style={{ padding: '8px 2px' }}>{error}</p>
  if (events.length === 0) return <p className="text" style={{ padding: '8px 2px' }}>No events found.</p>

  return (
    <div className="scroll" style={{ maxHeight: '60vh' }}>
      <div className="flex between items-center mb-2">
        <div className="dim">
          {collectionInfo?.name || 'NFT'} ({collectionInfo?.symbol || '???'}) — {filtered.length} event{filtered.length !== 1 ? 's' : ''}
        </div>
        {userAccount && (
          <label className="nowrap flex items-center gap-1 accent pointer">
            <input type="checkbox" checked={onlyMe} onChange={(e) => setOnlyMe(e.target.checked)} className="pointer" style={{ accentColor: 'var(--accent)' }} />
            Only me
          </label>
        )}
      </div>
      {filtered.length === 0 ? (
        <p className="text" style={{ padding: '8px 2px' }}>No matching events.</p>
      ) : (
        <DataTable
          headers={['', 'Details', 'Token', 'Time']}
          rows={filtered.map((evt, i) => {
            const cls = classifyEvent(evt, userAccount)
            return {
              key: `${evt._type}-${evt.indexer_block_height}-${i}`,
              cells: [
                {
                  content: (
                    <span className="flex items-center gap-1 nowrap" style={{ color: cls.color }}>
                      <FontAwesomeIcon icon={cls.icon} style={{ width: '14px' }} />
                      {cls.type}
                    </span>
                  ),
                },
                { content: getEventDetail(evt), style: { whiteSpace: 'nowrap' } },
                { content: getEventExtra(evt), style: { whiteSpace: 'nowrap' } },
                { content: formatTime(evt.indexer_ts), style: { fontSize: 'var(--fs)', color: 'var(--dim)', whiteSpace: 'nowrap' } },
              ],
            }
          })}
        />
      )}
    </div>
  )
}
