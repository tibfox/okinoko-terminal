import { useState, useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import { MAX_TOKEN_ID_LEN, MAX_URI_LEN, validateTokenId } from '../../lib/nftValidation.js'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftSetUriPopup({ onClose, onSuccess, aioha, contractId, collectionInfo }) {
  const { run, busy, error } = useContractAction(aioha)
  const [tokenId, setTokenId] = useState('')
  const [uri, setUri] = useState('')

  const tokenIdError = useMemo(() => {
    const trimmed = tokenId.trim()
    if (!trimmed) return null
    return validateTokenId(trimmed)
  }, [tokenId])

  const uriError = useMemo(() => {
    if (uri.trim() && uri.trim().length > MAX_URI_LEN) return `URI exceeds ${MAX_URI_LEN} characters`
    return null
  }, [uri])

  const isValid = useMemo(() => {
    if (tokenId.trim() === '' || uri.trim() === '') return false
    if (tokenIdError || uriError) return false
    return true
  }, [tokenId, uri, tokenIdError, uriError])

  const handleSubmit = async () => {
    if (!isValid || busy) return
    const payload = {
      id: tokenId.trim(),
      uri: uri.trim(),
    }
    await run(contractId, 'setURI', payload, {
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
        {collectionInfo?.symbol || '???'} — Set Token URI
      </div>

      <FormField label="Token ID" mandatory hintText={`The token ID to set the URI for (max ${MAX_TOKEN_ID_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={tokenId} maxLength={MAX_TOKEN_ID_LEN} onChange={(e) => setTokenId(e.target.value.slice(0, MAX_TOKEN_ID_LEN))} />
            {tokenIdError && <div className="notice notice--err">{tokenIdError}</div>}
          </>
        )}
      </FormField>

      <FormField label="URI" mandatory hintText={`The metadata URI for this token (max ${MAX_URI_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <TextField label={labelText} type="text" value={uri} maxLength={MAX_URI_LEN} onChange={(e) => setUri(e.target.value.slice(0, MAX_URI_LEN))} />
            {uriError && <div className="notice notice--err">{uriError}</div>}
          </>
        )}
      </FormField>

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleSubmit} disabled={!canSubmit}>
        {busy ? 'Setting URI...' : 'Set URI'}
      </Button>
    </div>
  )
}
