import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function NftSendPopup({ onClose, onSuccess, aioha, user, contractId, tokenId, balance, isUnique, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [to, setTo] = useState('hive:')
  const [amount, setAmount] = useState(isUnique ? '1' : '1')

  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : ''

  const parsedAmount = useMemo(() => {
    const n = parseInt(amount, 10)
    return isNaN(n) || n <= 0 ? null : n
  }, [amount])

  const validation = useMemo(() => {
    const receiverName = to.startsWith('hive:') ? to.slice(5) : to
    if (!receiverName.trim()) return { valid: false, error: null }
    if (receiverName.length < 3) return { valid: false, error: 'Username too short' }
    if (!isUnique) {
      if (!amount || parsedAmount === null || parsedAmount <= 0) return { valid: false, error: amount ? 'Amount must be greater than 0' : null }
      if (parsedAmount > balance) return { valid: false, error: `Amount exceeds your balance (${balance})` }
    }
    return { valid: true, error: null }
  }, [to, amount, parsedAmount, balance, isUnique])

  const handleSend = async () => {
    if (!validation.valid || busy) return
    const payload = {
      from: hiveAccount,
      to: to.trim(),
      id: tokenId,
      amount: isUnique ? 1 : parsedAmount,
      data: '',
    }
    await run(contractId, 'safeTransferFrom', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const handleReceiverChange = (e) => {
    setTo(normalizeReceiver(e.target.value))
  }

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} #{tokenId}{isUnique ? ' — Unique' : ` — Balance: ${balance}`}
      </div>

      <FormField label="Recipient" mandatory hintText="The Hive username to send the NFT to.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={to}
            onChange={handleReceiverChange}
            placeholder="hive:username"
          />
        )}
      </FormField>

      {!isUnique && (
        <FormField label="Amount" mandatory hintText={`Number of tokens to send (max: ${balance}).`}>
          {({ labelText }) => (
            <TextField label={labelText} type="number" min="1" max={balance} value={amount} onChange={(e) => setAmount(e.target.value)} />
          )}
        </FormField>
      )}

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleSend} disabled={!canSubmit}>
        {busy ? 'Sending...' : 'Send NFT'}
      </Button>
    </div>
  )
}
