import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function NftChangeOwnerPopup({ onClose, onSuccess, aioha, contractId, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [newOwner, setNewOwner] = useState('hive:')

  const isValid = useMemo(() => {
    const name = newOwner.startsWith('hive:') ? newOwner.slice(5) : newOwner
    return name.trim().length >= 3
  }, [newOwner])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = { newOwner: newOwner.trim() }
    await run(contractId, 'changeOwner', payload, {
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
        {collectionInfo?.symbol || '???'} — Transfer Ownership
      </div>

      <div className="notice notice--err">
        Warning: This will permanently transfer ownership of the contract. The new owner will have full control over the collection.
      </div>

      <FormField label="New Owner" mandatory hintText="The Hive account that will become the new owner.">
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

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Transferring...' : 'Transfer Ownership'}
      </Button>
    </div>
  )
}
