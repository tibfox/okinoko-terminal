import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { formatTokenBalance } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenMintPopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const decimals = tokenInfo?.decimals || 0
  const currentSupply = tokenInfo?.supply || 0
  const maxSupply = tokenInfo?.maxSupply || 0
  const mintableRaw = maxSupply > 0 ? maxSupply - currentSupply : null
  const mintableDisplay = mintableRaw !== null ? formatTokenBalance(mintableRaw, decimals) : 'Unlimited'

  const [amount, setAmount] = useState(decimals > 0 ? (1).toFixed(decimals) : '1')

  const rawAmount = useMemo(() => {
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) return null
    return Math.round(num * (10 ** decimals))
  }, [amount, decimals])

  const validation = useMemo(() => {
    if (!amount || rawAmount === null || rawAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
    if (mintableRaw !== null && rawAmount > mintableRaw) return { valid: false, error: `Amount exceeds mintable supply (${mintableDisplay})` }
    return { valid: true, error: null }
  }, [amount, rawAmount, mintableRaw, mintableDisplay])

  const handleMint = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'mint', { amount: String(rawAmount) }, {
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

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Supply: {formatTokenBalance(currentSupply, decimals)} / {maxSupply > 0 ? formatTokenBalance(maxSupply, decimals) : 'Unlimited'}
      </div>

      <FormField label="Amount" mandatory hintText={`Tokens to mint (remaining: ${mintableDisplay}).`}>
        {({ labelText }) => (
          <>
            <TextField
              label={labelText}
              type="number"
              min="0"
              step={decimals > 0 ? (1 / (10 ** decimals)).toFixed(decimals) : '1'}
              value={amount}
              onChange={(e) => {
                const val = e.target.value
                if (val !== '' && !/^\d*\.?\d*$/.test(val)) return
                if (decimals > 0) {
                  const parts = val.split('.')
                  if (parts[1] && parts[1].length > decimals) return
                } else if (val.includes('.')) { return }
                setAmount(val)
              }}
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

      <Button variant="primary" block onClick={handleMint} disabled={!canSubmit}>
        {busy ? 'Minting...' : 'Mint Tokens'}
      </Button>
    </div>
  )
}
