import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { formatTokenBalance, normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenSendPopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const decimals = tokenInfo?.decimals || 0
  const maxBalance = tokenInfo?.balance || 0
  const maxDisplay = formatTokenBalance(maxBalance, decimals)

  const smallestUnit = decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'

  const [receiver, setReceiver] = useState('hive:')
  const [amount, setAmount] = useState(smallestUnit)

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    const receiverName = receiver.startsWith('hive:') ? receiver.slice(5) : receiver
    if (!receiverName.trim()) return { valid: false, error: null }
    if (receiverName.length < 3) return { valid: false, error: 'Username too short' }

    if (!amount || rawAmount === null || rawAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
    if (rawAmount > maxBalance) return { valid: false, error: `Amount exceeds your balance (${maxDisplay})` }

    return { valid: true, error: null }
  }, [receiver, amount, rawAmount, maxBalance, maxDisplay])

  const handleSend = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'transfer', { to: receiver, amount: String(rawAmount) }, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const handleReceiverChange = (e) => {
    setReceiver(normalizeReceiver(e.target.value))
  }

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

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Balance: {maxDisplay}
      </div>

      <FormField label="Receiver" mandatory hintText="The Hive username to send tokens to.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={receiver}
            onChange={handleReceiverChange}
            placeholder="hive:username"
          />
        )}
      </FormField>

      <FormField label="Amount" mandatory hintText={`Tokens to send (max: ${maxDisplay}).`}>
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

      <Button variant="primary" block onClick={handleSend} disabled={!canSubmit}>
        {busy ? 'Sending...' : 'Send Tokens'}
      </Button>
    </div>
  )
}
