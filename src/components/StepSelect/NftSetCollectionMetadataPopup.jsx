import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftSetCollectionMetadataPopup({ onClose, onSuccess, aioha, contractId, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [metadata, setMetadata] = useState('')
  const [jsonError, setJsonError] = useState(null)

  const parsedMetadata = useMemo(() => {
    const trimmed = metadata.trim()
    if (!trimmed) {
      setJsonError(null)
      return null
    }
    try {
      const parsed = JSON.parse(trimmed)
      setJsonError(null)
      return parsed
    } catch (e) {
      setJsonError(e.message)
      return undefined
    }
  }, [metadata])

  const isValid = useMemo(() => {
    if (metadata.trim() === '') return false
    if (parsedMetadata === undefined) return false
    return true
  }, [metadata, parsedMetadata])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = {
      metadata: typeof parsedMetadata === 'object' ? JSON.stringify(parsedMetadata) : metadata.trim(),
    }
    await run(contractId, 'setCollectionMetadata', payload, {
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
        {collectionInfo?.symbol || '???'} — Set Collection Metadata
      </div>

      <FormField label="Metadata (JSON)" mandatory hintText="Collection-level metadata as a JSON object (e.g. name, description, icon URL, external links).">
        {({ labelText }) => (
          <div className="relative">
            <TextField
                multiline
                label={labelText}
                invalid={Boolean(jsonError)}
                spellcheck={false}
                value={metadata}
                onChange={(e) => setMetadata(e.target.value)}
                rows={Math.max(3, (metadata || '').split('\n').length)}
              />
            {jsonError && (
              <div className="notice notice--err">
                Invalid JSON: {jsonError}
              </div>
            )}
          </div>
        )}
      </FormField>

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Setting...' : 'Set Collection Metadata'}
      </Button>
    </div>
  )
}
