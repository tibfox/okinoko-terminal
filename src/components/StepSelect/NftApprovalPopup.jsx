import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import Switch from '../ui/Switch.jsx'
import useContractAction from '../../lib/useContractAction.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

export default function NftApprovalPopup({ onClose, onSuccess, aioha, contractId, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [operator, setOperator] = useState('hive:')
  const [approved, setApproved] = useState(true)

  const isValid = useMemo(() => {
    const name = operator.startsWith('hive:') ? operator.slice(5) : operator
    return name.trim().length >= 3
  }, [operator])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = {
      operator: operator.trim(),
      approved,
    }
    await run(contractId, 'setApprovalForAll', payload, {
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
        {collectionInfo?.symbol || '???'} — Operator Approval
      </div>
      <div className="bright line mb-2 well" style={{ padding: '0.5rem 0.75rem' }}>
        Heads up: approving an operator grants them permission to transfer <strong>all</strong> of your NFTs in this collection ({collectionInfo?.symbol || '???'}), not just one token.
      </div>

      <FormField label="Operator" mandatory hintText="The Hive account to grant or revoke transfer permissions.">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={operator}
            onChange={(e) => setOperator(normalizeReceiver(e.target.value))}
            placeholder="hive:username"
          />
        )}
      </FormField>

      <FormField label="Permission" hintText="Approve = operator can transfer all your tokens in this collection. Revoke = remove permission.">
        {() => (
          <div className="flex items-center gap-2">
            <span className="no-select" style={{ color: !approved ? 'var(--accent)' : 'var(--dim)' }}>Revoke</span>
            <Switch checked={approved} onChange={setApproved} />
            <span className="no-select" style={{ color: approved ? 'var(--accent)' : 'var(--dim)' }}>Approve</span>
          </div>
        )}
      </FormField>

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Processing...' : approved ? 'Approve Operator' : 'Revoke Approval'}
      </Button>
    </div>
  )
}
