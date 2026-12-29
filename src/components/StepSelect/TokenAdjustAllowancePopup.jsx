import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { formatTokenBalance } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenAdjustAllowancePopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo, spender, mode, currentAllowance, ownerBalance }) {
  const { run, busy, error } = useContractAction(aioha)
  const isIncrease = mode === 'increase'
  const decimals = tokenInfo?.decimals || 0
  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [amount, setAmount] = useState(smallestUnit)

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    if (!amount || rawAmount === null || rawAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
    if (isIncrease && ownerBalance != null) {
      const newAllowance = (currentAllowance || 0) + rawAmount
      if (newAllowance > ownerBalance) return { valid: false, error: 'New allowance would exceed the owner\'s balance' }
    }
    if (!isIncrease && currentAllowance != null) {
      if (rawAmount > currentAllowance) return { valid: false, error: 'Cannot decrease below 0' }
    }
    return { valid: true, error: null }
  }, [amount, rawAmount, isIncrease, currentAllowance, ownerBalance])

  const handleSubmit = async () => {
    if (!validation.valid || busy) return
    const method = isIncrease ? 'increaseAllowance' : 'decreaseAllowance'
    await run(contractId, method, { spender, amount: String(rawAmount) }, {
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
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — {isIncrease ? 'Increase' : 'Decrease'} allowance for {spender}
      </div>

      <div className="col gap-1">
        <div className="flex between">
          <span className="dim">Current Allowance</span>
          <span className="accent">{formatTokenBalance(currentAllowance || 0, decimals)}</span>
        </div>
        {isIncrease && ownerBalance != null && (
          <div className="flex between">
            <span className="dim">Owner Balance</span>
            <span className="accent">{formatTokenBalance(ownerBalance, decimals)}</span>
          </div>
        )}
        {rawAmount > 0 && (
          <div className="flex between line-top" style={{ paddingTop: '0.25rem' }}>
            <span className="dim">New Allowance</span>
            <span className="accent">
              {formatTokenBalance(
                isIncrease ? (currentAllowance || 0) + rawAmount : Math.max(0, (currentAllowance || 0) - rawAmount),
                decimals,
              )}
            </span>
          </div>
        )}
      </div>

      <FormField label="Amount" mandatory hintText={`Amount to ${isIncrease ? 'add to' : 'subtract from'} the current allowance.`}>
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

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Processing...' : (isIncrease ? 'Increase Allowance' : 'Decrease Allowance')}
      </Button>
    </div>
  )
}
