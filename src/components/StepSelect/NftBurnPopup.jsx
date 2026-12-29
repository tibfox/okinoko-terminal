import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftBurnPopup({ onClose, onSuccess, aioha, user, contractId, tokenId, balance, isUnique, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [amount, setAmount] = useState('1')

  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : ''

  const parsedAmount = useMemo(() => {
    if (isUnique) return 1
    const n = parseInt(amount, 10)
    return isNaN(n) || n <= 0 ? null : n
  }, [amount, isUnique])

  const isValid = useMemo(() => {
    if (isUnique) return true
    return parsedAmount !== null && parsedAmount <= balance
  }, [parsedAmount, balance, isUnique])

  const handleBurn = async () => {
    if (!isValid || busy) return
    const payload = {
      from: hiveAccount,
      id: tokenId,
      amount: parsedAmount,
    }
    await run(contractId, 'burn', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} #{tokenId}{isUnique ? ' — Unique' : ` — Balance: ${balance}`}
      </div>

      {!isUnique && (
        <FormField label="Amount to Burn" mandatory hintText={`Number of tokens to burn (max: ${balance}).`}>
          {({ labelText }) => (
            <TextField label={labelText} type="number" min="1" max={balance} value={amount} onChange={(e) => setAmount(e.target.value)} />
          )}
        </FormField>
      )}

      {!isUnique && parsedAmount !== null && parsedAmount > balance && (
        <div className="notice notice--err">
          Amount exceeds your balance of {balance}
        </div>
      )}

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleBurn} disabled={!isValid || busy}>
        {busy ? 'Burning...' : 'Burn NFT'}
      </Button>
    </div>
  )
}
