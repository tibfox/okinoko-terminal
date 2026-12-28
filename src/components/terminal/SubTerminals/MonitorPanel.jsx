import { useCallback, useEffect, useState } from 'preact/hooks'
import { blockId, fetchLatestBlocks } from '../../../lib/blocksApi.js'
import { accountLabel, amountLabel, operationLabel } from '../../../lib/describeTransaction.js'
import { formatUTC } from '../../../lib/friendlyDates.js'
import { TRANSACTION_API_HTTP } from '../../../lib/graphqlEndpoints.js'
import Button from '../../ui/Button.jsx'
import DataTable from '../../ui/DataTable.jsx'
import Notice from '../../ui/Notice.jsx'
import { Tabs } from '../../ui/Tabs.jsx'
import { getNetworkConfigFromCookie } from '../providers/NetworkTypeProvider.jsx'

const EXPLORER_URL = getNetworkConfigFromCookie().explorerUrl
const PAGE_SIZE = 20
const BLOCK_FETCH_COUNT = 200

const TRANSACTIONS_QUERY = /* GraphQL */ `
  query FindTransaction($filterOptions: TransactionFilter) {
    findTransaction(filterOptions: $filterOptions) {
      id
      anchr_height
      anchr_ts
      type
      required_auths
      status
      op_types
      ops {
        type
        data
      }
    }
  }
`

const NODE_INFO_QUERY = /* GraphQL */ `
  query LocalNodeInfo {
    localNodeInfo {
      last_processed_block
    }
  }
`

const WITNESSES_QUERY = /* GraphQL */ `
  query FindWitnessNodes($height: Uint64!) {
    witnessNodes(height: $height) {
      account
      enabled
    }
  }
`

const CONSENSUS_QUERY = /* GraphQL */ `
  query AccountConsensus($acc: String!) {
    getAccountBalance(account: $acc) {
      hive_consensus
    }
  }
`

async function query(text, variables = {}) {
  const response = await fetch(TRANSACTION_API_HTTP, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: text, variables }),
  })
  if (!response.ok) throw new Error(`Request failed with ${response.status}`)
  const { data, errors } = await response.json()
  if (errors?.length) throw new Error(errors[0]?.message ?? 'GraphQL error')
  return data
}

const fetchTransactions = async (page) => {
  const data = await query(TRANSACTIONS_QUERY, {
    filterOptions: { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
  })
  return data?.findTransaction ?? []
}

const fetchWitnesses = async () => {
  const height = (await query(NODE_INFO_QUERY))?.localNodeInfo?.last_processed_block
  if (!height) return []
  const nodes = (await query(WITNESSES_QUERY, { height }))?.witnessNodes ?? []
  const witnesses = await Promise.all(
    nodes
      .filter((node) => node?.enabled && node.account)
      .map(async ({ account }) => {
        const balance = await query(CONSENSUS_QUERY, { acc: `hive:${account}` }).catch(() => null)
        return { account, weight: Number(balance?.getAccountBalance?.hive_consensus ?? 0) / 1000 }
      }),
  )
  return witnesses.sort((a, b) => b.weight - a.weight)
}

const Explorer = ({ path, children }) => (
  <a href={`${EXPLORER_URL}/${path}`} target="_blank" rel="noreferrer">{children}</a>
)

const shorten = (text, length) => (text && text.length > length ? `${text.slice(0, length)}…` : text || '—')

const STATUS_TONE = { CONFIRMED: 'ok', FAILED: 'err' }
const STATUS_MARK = { CONFIRMED: 'OK', FAILED: 'FAIL' }

const transactionRow = (tx) => {
  const status = tx.status?.toUpperCase()
  const account = accountLabel(tx)
  return {
    key: tx.id,
    cells: [
      { content: formatUTC(tx.anchr_ts), style: { whiteSpace: 'nowrap' } },
      <span className={STATUS_TONE[status] ?? 'warn'}>{STATUS_MARK[status] ?? 'WAIT'}</span>,
      <span className="bright">{operationLabel(tx)}</span>,
      account ? <Explorer path={`address/${account}`}>{shorten(account.replace(/^hive:/, ''), 14)}</Explorer> : '—',
      { content: amountLabel(tx), style: { textAlign: 'right', whiteSpace: 'nowrap' } },
      <Explorer path={`tx/${tx.id}`}>{shorten(tx.id, 6)}</Explorer>,
    ],
  }
}

const blockRow = (block) => {
  const id = blockId(block)
  return {
    key: `${id}-${block?.block}`,
    cells: [
      id === null ? '—' : <Explorer path={`block/${id}`}>{id}</Explorer>,
      block?.proposer ? <Explorer path={`address/hive:${block.proposer}`}>{block.proposer}</Explorer> : '—',
      { content: formatUTC(block?.be_info?.ts ?? block?.ts), style: { whiteSpace: 'nowrap' } },
      <span className="dim">{shorten(block?.block, 13)}</span>,
    ],
  }
}

const witnessRow = ({ account, weight }) => ({
  key: account,
  cells: [
    <Explorer path={`address/hive:${account}`}>{account}</Explorer>,
    {
      content: weight.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
      style: { textAlign: 'right' },
    },
  ],
})

const VIEWS = {
  txs: {
    label: 'Txs',
    pollMs: 5_000,
    paged: true, // asks the server for one page at a time
    load: fetchTransactions,
    headers: ['Time', '', 'Operation', 'Account', { label: 'Amount', style: { textAlign: 'right' } }, 'Tx'],
    row: transactionRow,
  },
  blocks: {
    label: 'Blocks',
    pollMs: 15_000,
    load: () => fetchLatestBlocks(BLOCK_FETCH_COUNT),
    headers: ['Block', 'Proposer', 'Time', 'CID'],
    row: blockRow,
  },
  witnesses: {
    label: 'Witnesses',
    pollMs: 60_000,
    load: fetchWitnesses,
    headers: ['Witness', { label: 'Weight', style: { textAlign: 'right' } }],
    row: witnessRow,
  },
}

const TABS = Object.entries(VIEWS).map(([id, { label }]) => ({ id, label }))

function MonitorView({ view }) {
  const { load, pollMs, paged, headers, row, label } = view
  const [items, setItems] = useState(null)
  const [error, setError] = useState(false)
  const [page, setPage] = useState(1)
  const serverPage = paged ? page : 1

  const refresh = useCallback(async () => {
    try {
      return { items: await load(serverPage) }
    } catch {
      return { error: true }
    }
  }, [load, serverPage])

  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      const result = await refresh()
      if (cancelled) return
      setError(Boolean(result.error))
      if (result.items) setItems(result.items)
    }
    poll()
    const id = setInterval(poll, pollMs)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [refresh, pollMs])

  if (!items) {
    return error ? <Notice>Failed to load. Retrying...</Notice> : <p className="dim">Loading {label.toLowerCase()}...</p>
  }

  const visible = paged ? items : items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hasNext = paged ? items.length === PAGE_SIZE : page * PAGE_SIZE < items.length

  return (
    <div className="fill">
      {error && <Notice tone="warn">Connection lost. Retrying...</Notice>}
      <DataTable headers={headers} rows={visible.map(row)} />
      <div className="pager">
        <Button small disabled={page === 1} onClick={() => setPage(page - 1)}>&lt; Prev</Button>
        <span className="dim">Page {page}</span>
        <Button small disabled={!hasNext} onClick={() => setPage(page + 1)}>Next &gt;</Button>
      </div>
    </div>
  )
}

export default function MonitorPanel() {
  const [activeTab, setActiveTab] = useState('txs')
  return (
    <div className="fill">
      <Tabs small tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      <MonitorView key={activeTab} view={VIEWS[activeTab]} />
    </div>
  )
}
