import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function TokenTransferOwnerPopup({ onClose, onSuccess, aioha, user, contractId, tokenInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [newOwner, setNewOwner] = useState('hive:')

  const validation = useMemo(() => {
    const ownerName = newOwner.startsWith('hive:') ? newOwner.slice(5) : newOwner
    if (!ownerName.trim()) return { valid: false, error: null }
    if (ownerName.length < 3) return { valid: false, error: 'Username too short' }
    const currentUser = user?.startsWith('hive:') ? user : `hive:${user}`
    if (newOwner === currentUser) return { valid: false, error: 'Cannot transfer to yourself' }
    return { valid: true, error: null }
  }, [newOwner, user])

  const handleTransfer = async () => {
    if (!validation.valid || busy) return
    await run(contractId, 'changeOwner', { newOwner }, {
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
        {tokenInfo?.name || 'Token'} ({tokenInfo?.symbol || '???'}) — Transfer Ownership
      </div>

      <div className="err p-2 mb-1" style={{ border: '1px solid var(--err)' }}>
        Warning: This will permanently transfer control of this token contract. The new owner will be able to mint tokens and manage the contract. This action cannot be undone.
      </div>

      <FormField label="New Owner" mandatory hintText="The Hive account that will become the new contract owner.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={newOwner}
            onChange={(e) => setNewOwner(normalizeReceiver(e.target.value))}
            placeholder="hive:username"
          />
        )}
      </FormField>

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleTransfer} disabled={!canSubmit}>
        {busy ? 'Transferring...' : 'Transfer Ownership'}
      </Button>
    </div>
  )
}
