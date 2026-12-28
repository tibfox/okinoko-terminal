import { useState, useMemo, useEffect } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

const fetchProperties = async (graphqlEndpoint, contractId, tokenId) => {
  const query = `query GetProps($contractId: String!, $keys: [String!]!) {
    getStateByKeys(contractId: $contractId, keys: $keys)
  }`
  const res = await fetch(graphqlEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { contractId, keys: [`props|${tokenId}`] } }),
  })
  const json = await res.json()
  const state = json?.data?.getStateByKeys
  if (!state) return null
  const val = state[`props|${tokenId}`]
  if (val === undefined || val === null || val === '') return null
  return val
}

export default function NftSetPropertiesPopup({ onClose, onSuccess, aioha, contractId, tokenId, templateId, hasOwnProperties, collectionInfo, graphqlEndpoint }) {
  const { run, busy, error } = useContractAction(aioha)
  const [properties, setProperties] = useState('')
  const [jsonError, setJsonError] = useState(null)
  const [loadingProps, setLoadingProps] = useState(false)
  const isInherited = !hasOwnProperties && !!templateId

  useEffect(() => {
    if (!graphqlEndpoint || !contractId) return
    // If token has own properties, load them; otherwise load from template
    const targetTokenId = hasOwnProperties ? tokenId : (templateId || tokenId)
    if (!targetTokenId) return
    let cancelled = false
    setLoadingProps(true)
    fetchProperties(graphqlEndpoint, contractId, targetTokenId)
      .then((val) => {
        if (cancelled) return
        if (val != null) {
          try {
            let parsed = JSON.parse(val)
            // Unescape double-encoded JSON strings like "{\"hp\":100}"
            if (typeof parsed === 'string') parsed = JSON.parse(parsed)
            setProperties(JSON.stringify(parsed, null, 2))
          } catch {
            setProperties(val)
          }
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingProps(false) })
    return () => { cancelled = true }
  }, [graphqlEndpoint, contractId, tokenId, templateId, hasOwnProperties])

  const parsedProperties = useMemo(() => {
    const trimmed = properties.trim()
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
  }, [properties])

  const isValid = parsedProperties !== null && parsedProperties !== undefined

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = {
      id: tokenId,
      properties: typeof parsedProperties === 'object' ? JSON.stringify(parsedProperties) : parsedProperties,
    }
    await run(contractId, 'setProperties', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const canSubmit = isValid && !busy && !loadingProps

  return (
    <div className="form">
      {isInherited && (
        <div className="dim line mb-1" style={{ padding: '0.25rem 0.5rem' }}>
          These properties are inherited from template <span className="accent">#{templateId}</span>. Saving will give this token its own properties permanently.
        </div>
      )}

      <FormField label="Properties (JSON)" mandatory hintText="Custom metadata to attach to this token. Must be valid JSON.">
        {({ labelText }) => (
          <div className="relative">
            <TextField
                multiline
                label={labelText}
                invalid={Boolean(jsonError)}
                spellcheck={false}
                value={loadingProps ? 'Loading...' : properties}
                onChange={(e) => setProperties(e.target.value)}
                rows={Math.max(3, (properties || '').split('\n').length)}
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
        {busy ? 'Setting...' : 'Set Properties'}
      </Button>
    </div>
  )
}
