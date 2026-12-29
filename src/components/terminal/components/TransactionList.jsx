import { useContext, useEffect, useState } from 'preact/hooks'
import { TransactionContext } from '../../../transactions/context.js'
import { confirmDialog } from '../../../lib/dialog.js'
import { formatUTC } from '../../../lib/friendlyDates.js'
import { describeResult } from '../../../lib/transactionError.js'
import Button from '../../ui/Button.jsx'
import IconButton from '../../ui/IconButton.jsx'
import { Tabs } from '../../ui/Tabs.jsx'
import { useNetworkType } from '../providers/NetworkTypeProvider.jsx'

const STATUS = {
  pending: { label: 'PENDING', tone: 'warn', filter: 'Pending' },
  success: { label: 'CONFIRMED', tone: 'ok', filter: 'Done' },
  error: { label: 'FAILED', tone: 'err', filter: 'Failed' },
}

const shorten = (id) => (id.length > 14 ? `${id.slice(0, 14)}…` : id)

function Age({ tx }) {
  const [, setTick] = useState(0)
  const isPending = tx.status === 'pending'
  useEffect(() => {
    if (!isPending) return undefined
    const id = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(id)
  }, [isPending])

  if (isPending) return `${Math.floor((Date.now() - tx.startedAt) / 1000)}s`
  return tx.completedAt ? formatUTC(new Date(tx.completedAt).toISOString()) : ''
}

function Transaction({ tx, explorerUrl, onRemove }) {
  const [expanded, setExpanded] = useState(false)
  const status = STATUS[tx.status] ?? STATUS.pending

  return (
    <li className="tx">
      <div className="row between">
        <button type="button" className="link-button bright truncate" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '[-]' : '[+]'} {tx.action}
        </button>
        <IconButton small variant="quiet" title="Remove from list" onClick={() => onRemove(tx.id)}>x</IconButton>
      </div>
      <div className="row between">
        <span className={status.tone}>&gt; {status.label}</span>
        <span className="dim"><Age tx={tx} /></span>
      </div>
      <div className="row between dim small">
        <a href={`${explorerUrl}/tx/${tx.id}`} target="_blank" rel="noreferrer" title={tx.id}>{shorten(tx.id)}</a>
        <Button small variant="quiet" title="Copy transaction ID" onClick={() => navigator.clipboard.writeText(tx.id)}>
          Copy
        </Button>
      </div>
      {expanded && (
        <dl className="tx__details">
          <dt>Payload</dt>
          <dd>{typeof tx.payload === 'string' ? tx.payload : JSON.stringify(tx.payload, null, 2)}</dd>
          <dt>Return</dt>
          <dd>{describeResult(tx)}</dd>
        </dl>
      )}
    </li>
  )
}

export default function TransactionList() {
  const { state, removeTransaction, clearTransactions } = useContext(TransactionContext)
  const { networkConfig } = useNetworkType()
  const [filter, setFilter] = useState('all')

  const all = [...state.queue].reverse()
  const visible = filter === 'all' ? all : all.filter((tx) => tx.status === filter)

  const clear = async () => {
    const count = `${all.length} recent transaction${all.length === 1 ? '' : 's'}`
    if (await confirmDialog(`Remove ${count} from this list?`)) clearTransactions()
  }

  if (all.length === 0) return <p className="dim">No recent transactions.</p>

  return (
    <div className="fill">
      <Tabs
        small
        activeTab={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: `All ${all.length}` },
          ...Object.entries(STATUS).map(([id, { filter: label }]) => ({ id, label })),
        ]}
      />
      <ul className="tx-list scroll">
        {visible.map((tx) => (
          <Transaction key={tx.id} tx={tx} explorerUrl={networkConfig.explorerUrl} onRemove={removeTransaction} />
        ))}
        {visible.length === 0 && <li className="dim">None.</li>}
      </ul>
      <Button small onClick={clear}>Clear list</Button>
    </div>
  )
}
