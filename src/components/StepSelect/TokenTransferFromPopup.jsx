import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

const normalizeAccount = (val) => {
  let next = val.replace(/@/g, '')
  if (!next.startsWith('hive:') && next.trim() !== '') {
    next = 'hive:' + next.replace(/^hive:/, '').replace(/^:+/, '')
  }
  return next
}

export default function TokenTransferFromPopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo, defaultFrom }) {
  const { run, busy, error } = useContractAction(aioha)
  const decimals = tokenInfo?.decimals || 0
  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [from, setFrom] = useState(defaultFrom || 'hive:')
  const [to, setTo] = useState('hive:')
  const [amount, setAmount] = useState(smallestUnit)

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    const fromName = from.startsWith('hive:') ? from.slice(5) : from
    const toName = to.startsWith('hive:') ? to.slice(5) : to
    if (!fromName.trim()) return { valid: false, error: null }
    if (fromName.length < 3) return { valid: false, error: 'From username too short' }
    if (!toName.trim()) return { valid: false, error: null }
    if (toName.length < 3) return { valid: false, error: 'To username too short' }
    if (from === to) return { valid: false, error: 'Cannot transfer to same address' }
    if (!amount || rawAmount === null || rawAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
    return { valid: true, error: null }
  }, [from, to, amount, rawAmount])

  const handleSend = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'transferFrom', { from, to, amount: String(rawAmount) }, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const formatAmount = () => {
    const num = parseFloat(amount)
    if (isNaN(num)) return
    setAmount(num.toFixed(decimals))
  }

  const handleAmountChange = (e) => {
    const val = e.target.value
    if (val !== '' && !/^\d*\.?\d*$/.test(val)) return
    if (decimals > 0) {
      const parts = val.split('.')
      if (parts[1] && parts[1].length > decimals) return
    } else if (val.includes('.')) { return }
    setAmount(val)
  }

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Transfer using allowance
      </div>

      <FormField label="From (Owner)" mandatory hintText="The account whose tokens you have allowance to spend.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={from}
            onChange={(e) => setFrom(normalizeAccount(e.target.value))}
            placeholder="hive:username"
          />
        )}
      </FormField>

      <FormField label="To (Recipient)" mandatory hintText="The account to send tokens to.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={to}
            onChange={(e) => setTo(normalizeAccount(e.target.value))}
            placeholder="hive:username"
          />
        )}
      </FormField>

      <FormField label="Amount" mandatory hintText="Amount to transfer (must not exceed your allowance).">
        {({ labelText }) => (
          <>
            <TextField
              label={labelText}
              type="number"
              min="0"
              step={decimals > 0 ? smallestUnit : '1'}
              value={amount}
              onChange={handleAmountChange}
              onBlur={formatAmount}
            />
            {rawAmount > 0 && decimals > 0 && (
              <div className="dim mt-1">
                On-chain value: {rawAmount} smallest units
              </div>
            )}
          </>
        )}
      </FormField>

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleSend} disabled={!canSubmit}>
        {busy ? 'Sending...' : 'Transfer From'}
      </Button>
    </div>
  )
}
