import { useState, useMemo } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useTrackedContract from '../../lib/useTrackedContract.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function NftDistributePopup({ onClose, onSuccess, aioha, user, contractId, tokenId, balance, collectionInfo }) {
  const { callContract } = useTrackedContract(aioha)
  const [entries, setEntries] = useState([{ to: 'hive:', amount: '1' }])
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState(null)

  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : ''

  const totalAmount = useMemo(() => {
    return entries.reduce((sum, e) => {
      const n = parseInt(e.amount, 10)
      return sum + (isNaN(n) || n <= 0 ? 0 : n)
    }, 0)
  }, [entries])

  const validation = useMemo(() => {
    if (entries.length === 0) return { valid: false, error: null }
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]
      const name = e.to.startsWith('hive:') ? e.to.slice(5) : e.to
      if (!name.trim()) return { valid: false, error: null }
      if (name.length < 3) return { valid: false, error: `Recipient ${i + 1}: username too short` }
      const amt = parseInt(e.amount, 10)
      if (isNaN(amt) || amt <= 0) return { valid: false, error: `Recipient ${i + 1}: invalid amount` }
    }
    if (totalAmount > balance) return { valid: false, error: `Total amount (${totalAmount}) exceeds your balance (${balance})` }
    return { valid: true, error: null }
  }, [entries, totalAmount, balance])

  const addEntry = () => setEntries((prev) => [...prev, { to: 'hive:', amount: '1' }])
  const removeEntry = (idx) => setEntries((prev) => prev.filter((_, i) => i !== idx))
  const updateEntry = (idx, field, value) => {
    setEntries((prev) => prev.map((e, i) => i === idx ? { ...e, [field]: field === 'to' ? normalizeReceiver(value) : value } : e))
  }

  const handleDistribute = async () => {
    if (!validation.valid || isProcessing) return
    setIsProcessing(true)
    setError(null)

    try {
      // Group by recipient — if same recipient appears multiple times, sum amounts
      const grouped = {}
      for (const e of entries) {
        const to = e.to.trim()
        const amt = parseInt(e.amount, 10)
        grouped[to] = (grouped[to] || 0) + amt
      }

      const recipients = Object.keys(grouped)

      if (recipients.length === 1) {
        // Single recipient — use safeTransferFrom
        const payload = {
          from: hiveAccount,
          to: recipients[0],
          id: tokenId,
          amount: grouped[recipients[0]],
          data: '',
        }
        const res = await callContract(contractId, 'safeTransferFrom', payload, 10000, [], KeyTypes.Active)
        if (res?.success) {
          onSuccess?.()
          onClose()
        } else {
          setError(res?.error || 'Transaction failed')
        }
      } else {
        // Multiple recipients — one safeTransferFrom per recipient (single tokenId)
        let allOk = true
        for (const to of recipients) {
          const payload = {
            from: hiveAccount,
            to,
            id: tokenId,
            amount: grouped[to],
            data: '',
          }
          const res = await callContract(contractId, 'safeTransferFrom', payload, 10000, [], KeyTypes.Active)
          if (!res?.success) {
            setError(`Failed for ${to}: ${res?.error || 'Transaction failed'}`)
            allOk = false
            break
          }
        }
        if (allOk) {
          onSuccess?.()
          onClose()
        }
      }
    } catch (err) {
      setError(err.message || 'Unknown error')
    } finally {
      setIsProcessing(false)
    }
  }

  const canSubmit = validation.valid && !isProcessing
  const remaining = balance - totalAmount

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} #{tokenId} — Balance: {balance}
      </div>

      {entries.map((e, idx) => (
        <div key={idx} className="flex gap-2 items-end line" style={{ padding: '0.4rem 0.5rem' }}>
          <div style={{ flex: 3 }}>
            <FormField label={`Recipient ${entries.length > 1 ? idx + 1 : ''}`} mandatory>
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
                  min="1"
                  max={balance}
                  value={e.amount}
                  onChange={(ev) => updateEntry(idx, 'amount', ev.target.value)}
                />
              )}
            </FormField>
          </div>
          {entries.length > 1 && (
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

      <div className="flex items-center between">
        <Button small onClick={addEntry}>
          <FontAwesomeIcon icon={faPlus} /> Add Recipient
        </Button>
        <span style={{ color: remaining < 0 ? 'var(--err)' : 'var(--dim)' }}>
          {totalAmount} / {balance} ({remaining >= 0 ? `${remaining} remaining` : 'exceeds balance'})
        </span>
      </div>

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleDistribute} disabled={!canSubmit}>
        {isProcessing ? 'Distributing...' : `Distribute to ${entries.length} Recipient${entries.length !== 1 ? 's' : ''}`}
      </Button>
    </div>
  )
}
