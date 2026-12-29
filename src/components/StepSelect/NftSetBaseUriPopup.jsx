import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import { MAX_URI_LEN } from '../../lib/nftValidation.js'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftSetBaseUriPopup({ onClose, onSuccess, aioha, contractId, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [baseUri, setBaseUri] = useState(collectionInfo?.baseUri || '')

  const baseUriError = useMemo(() => {
    const trimmed = baseUri.trim()
    if (!trimmed) return null
    if (trimmed.length > MAX_URI_LEN) return `Base URI exceeds ${MAX_URI_LEN} characters`
    if (!trimmed.endsWith('/')) return 'Base URI must end with a trailing slash'
    return null
  }, [baseUri])

  const isValid = useMemo(() => {
    if (baseUri.trim() === '') return false
    if (baseUriError) return false
    return true
  }, [baseUri, baseUriError])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = { baseUri: baseUri.trim() }
    await run(contractId, 'setBaseURI', payload, {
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
        {collectionInfo?.symbol || '???'} — Set Base URI
      </div>

      <FormField label="Base URI" mandatory hintText={`The base URI for all token metadata. Must end with / (max ${MAX_URI_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={baseUri} maxLength={MAX_URI_LEN} onChange={(e) => setBaseUri(e.target.value.slice(0, MAX_URI_LEN))} />
            {baseUriError && <div className="notice notice--err">{baseUriError}</div>}
          </>
        )}
      </FormField>

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Setting...' : 'Set Base URI'}
      </Button>
    </div>
  )
}
