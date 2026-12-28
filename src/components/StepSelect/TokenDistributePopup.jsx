import { useState, useMemo } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash, faPlus } from '@fortawesome/free-solid-svg-icons'
import FloatingLabelInput from '../common/FloatingLabelInput.jsx'
import FormField from '../common/FormField.jsx'
import useTrackedContract from '../../lib/useTrackedContract.js'

function formatTokenBalance(balance, decimals) {
  if (!balance) return '0'
  if (!decimals) return String(Number(balance))
  const fixed = (balance / (10 ** decimals)).toFixed(decimals)
  return fixed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

const normalizeReceiver = (val) => {
  let next = val.replace(/@/g, '')
  if (!next.startsWith('hive:') && next.trim() !== '') {
    next = 'hive:' + next.replace(/^hive:/, '').replace(/^:+/, '')
  }
  return next
}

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
    <div className="neon-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '60vh', overflowY: 'auto' }}>
      <div style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-primary-darker)', marginBottom: '0.25rem' }}>
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Balance: {maxDisplay}
      </div>

      {entries.map((e, idx) => (
        <div key={idx} style={{
          display: 'flex', gap: '0.4rem', alignItems: 'flex-end',
          padding: '0.4rem 0.5rem',
          border: '1px solid var(--color-primary-darkest)',
        }}>
          <div style={{ flex: 3 }}>
            <FormField label={`Recipient ${idx + 1}`} mandatory>
              {({ labelText }) => (
                <FloatingLabelInput
                  label={labelText}
                  type="text"
                  value={e.to}
                  onChange={(ev) => updateEntry(idx, 'to', ev.target.value)}
                  placeholder="hive:username"
                  style={{ width: '100%' }}
                />
              )}
            </FormField>
          </div>
          <div style={{ flex: 1 }}>
            <FormField label="Amount" mandatory>
              {({ labelText }) => (
                <FloatingLabelInput
                  label={labelText}
                  type="number"
                  min="0"
                  step={smallestUnit}
                  value={e.amount}
                  onChange={(ev) => updateEntry(idx, 'amount', ev.target.value)}
                  style={{ width: '100%' }}
                />
              )}
            </FormField>
          </div>
          {entries.length > 2 && (
            <button
              type="button"
              onClick={() => removeEntry(idx)}
              style={{
                background: 'transparent', border: 'none', color: '#ff4444',
                cursor: 'pointer', padding: '0.4rem', fontSize: 'var(--font-size-base)',
              }}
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
        style={{
          background: 'transparent',
          border: '1px dashed var(--color-primary-darkest)',
          color: 'var(--color-primary-lighter)',
          cursor: 'pointer',
          padding: '0.5rem',
          fontSize: 'var(--font-size-base)',
          fontFamily: 'var(--font-family-base)',
        }}
      >
        <FontAwesomeIcon icon={faPlus} style={{ marginRight: '0.4rem' }} />
        Add recipient
      </button>

      <div style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-primary-darker)', marginTop: '0.25rem' }}>
        Total: {formatTokenBalance(totalRaw || 0, decimals)} / {maxDisplay} ({remaining >= 0 ? `${formatTokenBalance(remaining, decimals)} remaining` : 'exceeds balance'})
      </div>

      {(error || validation.error) && (
        <div style={{ fontSize: 'var(--font-size-base)', color: '#ff4444', padding: '0.25rem 0' }}>
          {error || validation.error}
        </div>
      )}

      <button
        type="button"
        onClick={handleSend}
        disabled={!canSubmit}
        style={{
          border: '1px solid var(--color-primary-darkest)',
          background: canSubmit ? 'var(--color-primary-darkest)' : 'transparent',
          color: canSubmit ? 'var(--color-primary)' : 'var(--color-primary-darker)',
          padding: '0.75rem 1rem',
          cursor: canSubmit ? 'pointer' : 'not-allowed',
          fontSize: 'var(--font-size-base)',
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          fontFamily: 'var(--font-family-base)',
          transition: 'all 0.2s ease',
          opacity: canSubmit ? 1 : 0.4,
          marginTop: '0.5rem',
        }}
      >
        {isProcessing ? 'Distributing...' : `Distribute to ${entries.length} recipients`}
      </button>
    </div>
  )
}
