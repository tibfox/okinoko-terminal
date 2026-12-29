import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import { MAX_ADDRESS_LEN, MAX_TOKEN_ID_LEN, validateAddress, validateTokenId } from '../../lib/nftValidation.js'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function NftTokenApprovePopup({ onClose, onSuccess, aioha, contractId, collectionInfo, initialTokenId, maxAmount, isUnique }) {
  const { run, busy, error } = useContractAction(aioha)
  const [spender, setSpender] = useState('hive:')
  const [tokenId, setTokenId] = useState(initialTokenId || '')
  const [amount, setAmount] = useState('1')
  const showAmount = !isUnique

  const effectiveMax = (initialTokenId && tokenId.trim() === initialTokenId && Number.isFinite(maxAmount)) ? maxAmount : null

  const spenderError = useMemo(() => {
    const trimmed = spender.trim()
    if (!trimmed) return null
    return validateAddress(trimmed)
  }, [spender])

  const tokenIdError = useMemo(() => {
    const trimmed = tokenId.trim()
    if (!trimmed) return null
    return validateTokenId(trimmed)
  }, [tokenId])

  const parsedAmount = useMemo(() => {
    const n = parseInt(amount, 10)
    return isNaN(n) || n < 0 ? null : n
  }, [amount])

  const amountError = useMemo(() => {
    if (parsedAmount === null) return null
    if (effectiveMax !== null && parsedAmount > effectiveMax) {
      return `You only hold ${effectiveMax}`
    }
    return null
  }, [parsedAmount, effectiveMax])

  const isValid = useMemo(() => {
    const name = spender.startsWith('hive:') ? spender.slice(5) : spender
    if (!name.trim() || name.length < 3) return false
    if (!tokenId.trim()) return false
    if (spenderError || tokenIdError) return false
    if (parsedAmount === null) return false
    if (amountError) return false
    return true
  }, [spender, tokenId, parsedAmount, spenderError, tokenIdError, amountError])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = {
      spender: spender.trim(),
      id: tokenId.trim(),
      amount: parsedAmount,
    }
    await run(contractId, 'approve', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const canSubmit = isValid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} — Token Approval (ERC-6909)
      </div>

      <FormField label="Spender" mandatory hintText="The Hive account to approve for spending this specific token.">
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={spender} maxLength={MAX_ADDRESS_LEN} onChange={(e) => setSpender(normalizeReceiver(e.target.value))} placeholder="hive:username" />
            {spenderError && <div className="notice notice--err">{spenderError}</div>}
          </>
        )}
      </FormField>

      <FormField label="Token ID" mandatory hintText={`The specific token ID to approve (max ${MAX_TOKEN_ID_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={tokenId} maxLength={MAX_TOKEN_ID_LEN} onChange={(e) => setTokenId(e.target.value.slice(0, MAX_TOKEN_ID_LEN))} />
            {tokenIdError && <div className="notice notice--err">{tokenIdError}</div>}
          </>
        )}
      </FormField>

      {showAmount && (
        <FormField label="Amount" mandatory hintText={`Number of tokens the spender is allowed to transfer. Set to 0 to revoke.${effectiveMax !== null ? ` You hold ${effectiveMax}.` : ''}`}>
          {({ labelText }) => (
            <>
              <TextField label={labelText} type="number" min="0" max={effectiveMax !== null ? effectiveMax : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} />
              {amountError && <div className="notice notice--err">{amountError}</div>}
            </>
          )}
        </FormField>
      )}

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Approving...' : parsedAmount === 0 ? 'Revoke Token Approval' : 'Approve Token'}
      </Button>
    </div>
  )
}
