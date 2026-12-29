import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import Switch from '../ui/Switch.jsx'
import { MAX_NAME_LEN, MAX_SYMBOL_LEN, MAX_URI_LEN } from '../../lib/nftValidation.js'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftInitPopup({ onClose, onSuccess, aioha, user, contractId, defaultName }) {
  const { run, busy, error } = useContractAction(aioha)
  const [name, setName] = useState(defaultName || '')
  const [symbol, setSymbol] = useState('')
  const [baseUri, setBaseUri] = useState('')
  const [trackMinted, setTrackMinted] = useState(false)
  const [customProperties, setCustomProperties] = useState(false)
  const [description, setDescription] = useState('')
  const [iconUrl, setIconUrl] = useState('')
  const [metadataJson, setMetadataJson] = useState('')
  const [jsonError, setJsonError] = useState(null)

  const parsedMetadataJson = useMemo(() => {
    const trimmed = metadataJson.trim()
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
  }, [metadataJson])

  const nameError = useMemo(() => {
    if (name.trim() && name.trim().length > MAX_NAME_LEN) return `Name exceeds ${MAX_NAME_LEN} characters`
    return null
  }, [name])

  const symbolError = useMemo(() => {
    if (symbol.trim() && symbol.trim().length > MAX_SYMBOL_LEN) return `Symbol exceeds ${MAX_SYMBOL_LEN} characters`
    return null
  }, [symbol])

  const baseUriError = useMemo(() => {
    if (baseUri.trim() && baseUri.trim().length > MAX_URI_LEN) return `Base URI exceeds ${MAX_URI_LEN} characters`
    if (baseUri.trim() && !baseUri.trim().endsWith('/')) return 'Base URI must end with a trailing slash'
    return null
  }, [baseUri])

  const isValid = useMemo(() => {
    if (name.trim() === '' || symbol.trim() === '') return false
    if (nameError || symbolError || baseUriError) return false
    if (customProperties && parsedMetadataJson === undefined) return false
    return true
  }, [name, symbol, customProperties, parsedMetadataJson, nameError, symbolError, baseUriError])

  const handleInit = async () => {
    if (!isValid || busy) return
    const payload = {
      name: name.trim(),
      symbol: symbol.trim(),
      baseUri: baseUri.trim(),
    }
    if (trackMinted) payload.trackMinted = true

    if (customProperties) {
      if (parsedMetadataJson) payload.metadata = JSON.stringify(parsedMetadataJson)
    } else {
      const meta = {}
      if (description.trim()) meta.description = description.trim()
      if (iconUrl.trim()) meta.icon = iconUrl.trim()
      if (Object.keys(meta).length > 0) payload.metadata = JSON.stringify(meta)
    }
    await run(contractId, 'init', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  return (
    <div className="form">
      <div className="dim mb-1">
        Contract: {contractId.slice(0, 12)}…
      </div>

      <FormField label="Collection Name" mandatory hintText={`The name of your NFT collection (max ${MAX_NAME_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={name} maxLength={MAX_NAME_LEN} onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LEN))} />
            {nameError && <div className="notice notice--err">{nameError}</div>}
          </>
        )}
      </FormField>

      <FormField label="Symbol" mandatory hintText={`The ticker symbol for your collection (max ${MAX_SYMBOL_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={symbol} maxLength={MAX_SYMBOL_LEN} onChange={(e) => setSymbol(e.target.value.toUpperCase().slice(0, MAX_SYMBOL_LEN))} />
            {symbolError && <div className="notice notice--err">{symbolError}</div>}
          </>
        )}
      </FormField>

      <FormField label="Base URI" hintText={`Base URI for token metadata. Token IDs are appended (max ${MAX_URI_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={baseUri} maxLength={MAX_URI_LEN} onChange={(e) => setBaseUri(e.target.value.slice(0, MAX_URI_LEN))} />
            {baseUriError && <div className="notice notice--err">{baseUriError}</div>}
          </>
        )}
      </FormField>

      <FormField label="Track Minted" hintText="If enabled, burned tokens cannot be re-minted.">
        {() => (
          <div className="flex items-center gap-2">
            <span className="dim no-select">Burned tokens:</span>
            <span className="no-select" style={{ color: !trackMinted ? 'var(--accent)' : 'var(--dim)' }}>Re-mintable</span>
            <Switch checked={trackMinted} onChange={setTrackMinted} />
            <span className="no-select" style={{ color: trackMinted ? 'var(--accent)' : 'var(--dim)' }}>Burned forever</span>
          </div>
        )}
      </FormField>

      <FormField label="Custom Properties" hintText="Toggle to enter metadata as raw JSON instead of individual fields.">
        {() => (
          <div className="flex items-center gap-2">
            <span className="dim no-select">Collection properties:</span>
            <span className="no-select" style={{ color: !customProperties ? 'var(--accent)' : 'var(--dim)' }}>Simple</span>
            <Switch checked={customProperties} onChange={setCustomProperties} />
            <span className="no-select" style={{ color: customProperties ? 'var(--accent)' : 'var(--dim)' }}>Custom JSON</span>
          </div>
        )}
      </FormField>

      {!customProperties ? (
        <>
          <FormField label="Description" hintText="A short description of the collection.">
            {({ labelText }) => (
              <TextField label={labelText} type="text" value={description} onChange={(e) => setDescription(e.target.value)} />
            )}
          </FormField>

          <FormField label="Collection Icon URL" hintText="URL of the collection's icon or logo image.">
            {({ labelText }) => (
              <TextField label={labelText} type="text" value={iconUrl} onChange={(e) => setIconUrl(e.target.value)} placeholder="https://…" />
            )}
          </FormField>
        </>
      ) : (
        <FormField label="Metadata (JSON)" hintText="Custom collection metadata as a JSON object. Stored in contract state.">
          {({ labelText }) => (
            <div className="relative">
              <TextField
                multiline
                label={labelText}
                invalid={Boolean(jsonError)}
                spellcheck={false}
                value={metadataJson}
                onChange={(e) => setMetadataJson(e.target.value)}
                rows={Math.max(3, (metadataJson || '').split('\n').length)}
              />
              {jsonError && (
                <div className="notice notice--err">
                  Invalid JSON: {jsonError}
                </div>
              )}
            </div>
          )}
        </FormField>
      )}

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleInit} disabled={!isValid || busy}>
        {busy ? 'Initializing...' : 'Initialize Collection'}
      </Button>
    </div>
  )
}
