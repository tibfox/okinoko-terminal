import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenApprovePopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const decimals = tokenInfo?.decimals || 0
  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [spender, setSpender] = useState('hive:')
  const [amount, setAmount] = useState(smallestUnit)

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num < 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    const spenderName = spender.startsWith('hive:') ? spender.slice(5) : spender
    if (!spenderName.trim()) return { valid: false, error: null }
    if (spenderName.length < 3) return { valid: false, error: 'Username too short' }
    if (rawAmount === null || rawAmount < 0) return { valid: false, error: 'Invalid amount' }
    return { valid: true, error: null }
  }, [spender, rawAmount])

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
    } else if (val.includes('.')) {
      return
    }
    setAmount(val)
  }

  const handleApprove = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'approve', { spender, amount: String(rawAmount) }, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Set spending allowance
      </div>

      <FormField label="Spender" mandatory hintText="The Hive account to authorize spending your tokens.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={spender}
            onChange={(e) => setSpender(normalizeReceiver(e.target.value))}
            placeholder="hive:username"
          />
        )}
      </FormField>

      <FormField label="Allowance" mandatory hintText="Amount the spender is allowed to transfer on your behalf. Set to 0 to revoke.">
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

      <Button variant="primary" block onClick={handleApprove} disabled={!canSubmit}>
        {busy ? 'Approving...' : 'Set Allowance'}
      </Button>
    </div>
  )
}
