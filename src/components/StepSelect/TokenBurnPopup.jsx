import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { formatTokenBalance } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenBurnPopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const decimals = tokenInfo?.decimals || 0
  const maxBalance = tokenInfo?.balance || 0
  const maxDisplay = formatTokenBalance(maxBalance, decimals)
  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [amount, setAmount] = useState(smallestUnit)

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    if (!amount || rawAmount === null || rawAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
    if (rawAmount > maxBalance) return { valid: false, error: `Amount exceeds your balance (${maxDisplay})` }
    return { valid: true, error: null }
  }, [amount, rawAmount, maxBalance, maxDisplay])

  const formatAmount = () => {
    const num = parseFloat(amount)
    if (isNaN(num)) return
    setAmount(num.toFixed(decimals))
  }

  const maxDisplayNum = decimals > 0 ? maxBalance / (10 ** decimals) : maxBalance

  const handleAmountChange = (e) => {
    const val = e.target.value
    if (val !== '' && !/^\d*\.?\d*$/.test(val)) return
    if (decimals > 0) {
      const parts = val.split('.')
      if (parts[1] && parts[1].length > decimals) return
    } else if (val.includes('.')) {
      return
    }
    const num = parseFloat(val)
    if (!isNaN(num) && num > maxDisplayNum) {
      setAmount(maxDisplayNum.toFixed(decimals))
      return
    }
    setAmount(val)
  }

  const handleBurn = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'burn', { amount: String(rawAmount) }, {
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
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Balance: {maxDisplay}
      </div>

      <FormField label="Amount" mandatory hintText={`Tokens to burn (max: ${maxDisplay}).`}>
        {({ labelText }) => (
          <>
            <TextField
              label={labelText}
              type="number"
              min="0"
              step={decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'}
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

      <Button variant="primary" block onClick={handleBurn} disabled={!canSubmit}>
        {busy ? 'Burning...' : 'Burn Tokens'}
      </Button>
    </div>
  )
}
