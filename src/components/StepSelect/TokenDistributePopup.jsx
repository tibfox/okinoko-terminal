import { useState, useMemo } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash, faPlus } from '@fortawesome/free-solid-svg-icons'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useTrackedContract from '../../lib/useTrackedContract.js'
import { formatTokenBalance, normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenDistributePopup({ onClose, onSuccess, aioha, contractId, tokenInfo }) {
  const { callContract } = useTrackedContract(aioha)
  const decimals = tokenInfo?.decimals || 0
  const maxBalance = tokenInfo?.balance || 0
  const maxDisplay = formatTokenBalance(maxBalance, decimals)
  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [entries, setEntries] = useState([
    { to: 'hive:', amount: smallestUnit },
    { to: 'hive:', amount: smallestUnit },
  ])
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState(null)

  const parseRaw = (val) => {
    const num = parseFloat(val)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }

  const totalRaw = useMemo(() => {
    let sum = 0
    for (const e of entries) {
      const raw = parseRaw(e.amount)
      if (raw === null) return null
      sum += raw
    }
    return sum
  }, [entries, decimals])

  const validation = useMemo(() => {
    if (entries.length < 2) return { valid: false, error: 'At least 2 recipients required' }
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]
      const name = e.to.startsWith('hive:') ? e.to.slice(5) : e.to
      if (!name.trim() || name.length < 3) return { valid: false, error: `Recipient ${i + 1}: username too short` }
      const raw = parseRaw(e.amount)
      if (raw === null) return { valid: false, error: `Recipient ${i + 1}: invalid amount` }
    }
    if (totalRaw === null) return { valid: false, error: 'Invalid amounts' }
    if (totalRaw > maxBalance) return { valid: false, error: `Total (${formatTokenBalance(totalRaw, decimals)}) exceeds your balance (${maxDisplay})` }
    return { valid: true, error: null }
  }, [entries, totalRaw, maxBalance, decimals, maxDisplay])

  const updateEntry = (idx, field, value) => {
    setEntries((prev) => prev.map((e, i) => {
      if (i !== idx) return e
      if (field === 'to') return { ...e, to: normalizeReceiver(value) }
      if (field === 'amount') {
        if (value !== '' && !/^\d*\.?\d*$/.test(value)) return e
        if (decimals > 0) {
          const parts = value.split('.')
          if (parts[1] && parts[1].length > decimals) return e
        } else if (value.includes('.')) {
          return e
        }
        return { ...e, amount: value }
      }
      return e
    }))
  }

  const addEntry = () => setEntries((prev) => [...prev, { to: 'hive:', amount: smallestUnit }])
  const removeEntry = (idx) => setEntries((prev) => prev.filter((_, i) => i !== idx))

  const handleSend = async () => {
    if (!validation.valid || isProcessing) return
    setIsProcessing(true)
    setError(null)

    try {
      for (const e of entries) {
        const raw = parseRaw(e.amount)
        const payload = { to: e.to.trim(), amount: String(raw) }
        const res = await callContract(contractId, 'transfer', payload, 10000, [], KeyTypes.Active)
        if (!res?.success) {
          setError(`Failed for ${e.to.trim()}: ${res?.error || 'Transaction failed'}`)
          setIsProcessing(false)
          return
        }
      }
      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err.message || 'Unknown error')
    } finally {
      setIsProcessing(false)
    }
  }

  const canSubmit = validation.valid && !isProcessing
  const remaining = maxBalance - (totalRaw || 0)

  return (
    <div className="form">
      <div className="dim mb-1">
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Balance: {maxDisplay}
      </div>

      {entries.map((e, idx) => (
        <div key={idx} className="flex gap-2 items-end line" style={{ padding: '0.4rem 0.5rem' }}>
          <div style={{ flex: 3 }}>
            <FormField label={`Recipient ${idx + 1}`} mandatory>
              {({ labelText }) => (
                <TextField
                  label={labelText}
                  type="text"
                  value={e.to}
                  onChange={(ev) => updateEntry(idx, 'to', ev.target.value)}
                  placeholder="hive:username"
                />
              )}
            </FormField>
          </div>
          <div className="grow">
            <FormField label="Amount" mandatory>
              {({ labelText }) => (
                <TextField
                  label={labelText}
                  type="number"
                  min="0"
                  step={smallestUnit}
                  value={e.amount}
                  onChange={(ev) => updateEntry(idx, 'amount', ev.target.value)}
                />
              )}
            </FormField>
          </div>
          {entries.length > 2 && (
            <button
              type="button"
              onClick={() => removeEntry(idx)}
              className="err pointer p-2"
              title="Remove"
            >
              <FontAwesomeIcon icon={faTrash} />
            </button>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={addEntry}
        className="text pointer p-2" style={{ border: '1px dashed var(--line)' }}
      >
        <FontAwesomeIcon icon={faPlus} className="mr-2" />
        Add recipient
      </button>

      <div className="dim mt-1">
        Total: {formatTokenBalance(totalRaw || 0, decimals)} / {maxDisplay} ({remaining >= 0 ? `${formatTokenBalance(remaining, decimals)} remaining` : 'exceeds balance'})
      </div>

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleSend} disabled={!canSubmit}>
        {isProcessing ? 'Distributing...' : `Distribute to ${entries.length} recipients`}
      </Button>
    </div>
  )
}
