import { useState, useMemo, useEffect, useCallback } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import Switch from '../ui/Switch.jsx'
import NftPropertiesInput from '../common/NftPropertiesInput.jsx'
import { MAX_TOKEN_ID_LEN, validateTokenId, validateAddress } from '../../lib/nftValidation.js'
import useContractAction from '../../lib/useContractAction.js'

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function generateRandomId() {
  const arr = new Uint8Array(32)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => CHARS[b % CHARS.length]).join('')
}

import ADJECTIVES from '../../data/adjectives.json'
import NOUNS from '../../data/nouns.json'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

function cryptoRand() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000
}

function generateAdjNounId() {
  const pick = (arr) => arr[Math.floor(cryptoRand() * arr.length)]
  const sep = pick(['-', '_', '.', ''])
  const noun = pick(NOUNS)
  const adj1 = pick(ADJECTIVES)
  if (cryptoRand() < 0.5) {
    const adj2 = pick(ADJECTIVES)
    return `${adj1}${sep}${adj2}${sep}${noun}`
  }
  return `${adj1}${sep}${noun}`
}

async function checkTokenIdExists(hasuraHttp, contractId, tokenId) {
  if (!hasuraHttp || !contractId || !tokenId) return false
  try {
    const res = await fetch(hasuraHttp, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractId: String!, $tokenId: String!) {
          magi_nft_token_supply(where: { contract_id: { _eq: $contractId }, token_id: { _eq: $tokenId } }) {
            current_supply
          }
        }`,
        variables: { contractId, tokenId },
      }),
    })
    const data = await res.json()
    const rows = data?.data?.magi_nft_token_supply || []
    return rows.length > 0 && Number(rows[0].current_supply) > 0
  } catch {
    return false
  }
}

export default function NftMintPopup({ onClose, onSuccess, aioha, user, contractId, collectionInfo, hasuraHttp, initialTokenId, initialEditioned }) {
  const { run, busy, error } = useContractAction(aioha)
  const defaultTo = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : 'hive:'
  const [to, setTo] = useState(defaultTo)
  const [tokenId, setTokenId] = useState(initialTokenId || '')
  const [isEditioned, setIsEditioned] = useState(initialEditioned || false)
  const [amount, setAmount] = useState('1')
  const [maxSupply, setMaxSupply] = useState('100')
  const [soulbound, setSoulbound] = useState(false)
  const [properties, setProperties] = useState('')
  const [propertiesTemplate, setPropertiesTemplate] = useState('')
  const [tokenIdTaken, setTokenIdTaken] = useState(!!initialTokenId)
  const [checkingTokenId, setCheckingTokenId] = useState(false)
  const handleRandomId = useCallback(() => {
    setTokenId(generateRandomId())
  }, [])

  const handleAdjNounId = useCallback(() => {
    setTokenId(generateAdjNounId())
  }, [])

  // Debounced check if token ID already exists
  useEffect(() => {
    const trimmed = tokenId.trim()
    if (!trimmed) {
      setTokenIdTaken(false)
      setCheckingTokenId(false)
      return
    }
    setCheckingTokenId(true)
    const timer = setTimeout(async () => {
      const exists = await checkTokenIdExists(hasuraHttp, contractId, trimmed)
      setTokenIdTaken(exists)
      setCheckingTokenId(false)
    }, 400)
    return () => clearTimeout(timer)
  }, [tokenId, hasuraHttp, contractId])

  const parsedAmount = useMemo(() => {
    const n = parseInt(amount, 10)
    return isNaN(n) || n <= 0 ? null : n
  }, [amount])

  const parsedMaxSupply = useMemo(() => {
    const n = parseInt(maxSupply, 10)
    return isNaN(n) || n <= 0 ? null : n
  }, [maxSupply])

  const parsedProperties = useMemo(() => {
    const trimmed = properties.trim()
    if (!trimmed) return null
    try {
      return JSON.parse(trimmed)
    } catch {
      return undefined
    }
  }, [properties])

  const amountExceedsSupply = isEditioned && parsedAmount !== null && parsedMaxSupply !== null && parsedAmount > parsedMaxSupply

  const tokenIdError = useMemo(() => {
    const trimmed = tokenId.trim()
    if (!trimmed) return null
    return validateTokenId(trimmed)
  }, [tokenId])

  const addressError = useMemo(() => {
    const trimmed = to.trim()
    if (!trimmed) return null
    return validateAddress(trimmed)
  }, [to])

  const templateError = useMemo(() => {
    const trimmed = propertiesTemplate.trim()
    if (!trimmed) return null
    return validateTokenId(trimmed)
  }, [propertiesTemplate])

  const mintingExisting = isEditioned && tokenIdTaken

  const isValid = useMemo(() => {
    const receiverName = to.startsWith('hive:') ? to.slice(5) : to
    if (!receiverName.trim() || receiverName.length < 3) return false
    if (!tokenId.trim()) return false
    if (tokenIdError || addressError) return false
    if (tokenIdTaken && !isEditioned) return false
    if (mintingExisting) {
      // Only need a valid amount when minting to an existing token
      if (parsedAmount === null) return false
      return true
    }
    if (!mintingExisting && templateError) return false
    if (isEditioned && (parsedAmount === null || parsedMaxSupply === null)) return false
    if (amountExceedsSupply) return false
    if (parsedProperties === undefined) return false
    return true
  }, [to, tokenId, isEditioned, parsedAmount, parsedMaxSupply, parsedProperties, tokenIdTaken, mintingExisting, amountExceedsSupply, tokenIdError, addressError, templateError])

  const handleMint = async () => {
    if (!isValid || busy) return
    const payload = {
      to: to.trim(),
      id: tokenId.trim(),
      amount: isEditioned ? parsedAmount : 1,
      data: '',
    }
    if (mintingExisting) {
      // Minting to existing token — only send to, id, amount, data
    } else if (isEditioned) {
      if (parsedMaxSupply) payload.maxSupply = parsedMaxSupply
      if (soulbound) payload.soulbound = true
      if (parsedProperties) payload.properties = typeof parsedProperties === 'object' ? JSON.stringify(parsedProperties) : parsedProperties
      if (propertiesTemplate.trim()) payload.propertiesTemplate = propertiesTemplate.trim()
    } else {
      payload.maxSupply = 1
      if (soulbound) payload.soulbound = true
      if (parsedProperties) payload.properties = typeof parsedProperties === 'object' ? JSON.stringify(parsedProperties) : parsedProperties
      if (propertiesTemplate.trim()) payload.propertiesTemplate = propertiesTemplate.trim()
    }
    await run(contractId, 'mint', payload, {
      rcLimit: 100000,
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const handleReceiverChange = (e) => {
    setTo(normalizeReceiver(e.target.value))
  }

  const canSubmit = isValid && !busy

  return (
    <div className="form">
      <FormField label="Recipient" mandatory hintText="The Hive username to mint the NFT to.">
        {({ labelText }) => (
          <>
            <TextField
              label={labelText}
              type="text"
              value={to}
              onChange={handleReceiverChange}
              placeholder="hive:username"
            />
            {addressError && <div className="notice notice--err">{addressError}</div>}
          </>
        )}
      </FormField>

      <FormField label="Token ID" mandatory hintText={`A unique identifier for this token (max ${MAX_TOKEN_ID_LEN} chars).`}>
        {({ labelText }) => (
          <>
            <div className="flex gap-2">
              <TextField label={labelText} type="text" value={tokenId} maxLength={MAX_TOKEN_ID_LEN} onChange={(e) => setTokenId(e.target.value.slice(0, MAX_TOKEN_ID_LEN))} className="grow" />
              <Button small onClick={handleRandomId} title="Generate random 32-char ID" className="no-shrink">
                Random
              </Button>
              <Button small onClick={handleAdjNounId} title="Generate adjective+noun ID" className="no-shrink">
                Adj+Noun
              </Button>
            </div>
            {tokenIdError && <div className="notice notice--err">{tokenIdError}</div>}
            {tokenIdTaken && !checkingTokenId && (
              <div className="mt-1" style={{ color: isEditioned ? 'var(--accent)' : 'var(--err)' }}>
                {isEditioned
                  ? 'This token ID already exists. Minting will add to the existing supply.'
                  : 'This token ID already exists. Unique tokens cannot be minted again.'}
              </div>
            )}
            {checkingTokenId && tokenId.trim() && (
              <div className="dim mt-1">
                Checking availability...
              </div>
            )}
          </>
        )}
      </FormField>

      {mintingExisting ? (
        <FormField label="Amount" mandatory hintText="Number of additional tokens to mint.">
          {({ labelText }) => (
            <TextField label={labelText} type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
          )}
        </FormField>
      ) : (
        <>
          <FormField label="Editions" hintText="Unique = 1-of-1 NFT. Editioned = multiple copies with a max supply.">
            {() => (
              <div className="flex items-center gap-2">
                <span className="dim no-select">Editions:</span>
                <span className="no-select" style={{ color: !isEditioned ? 'var(--accent)' : 'var(--dim)' }}>Unique</span>
                <Switch checked={isEditioned} onChange={setIsEditioned} />
                <span className="no-select" style={{ color: isEditioned ? 'var(--accent)' : 'var(--dim)' }}>Editioned</span>
              </div>
            )}
          </FormField>

          {isEditioned && (
            <>
              <FormField label="Amount" mandatory hintText="Number of tokens to mint in this batch.">
                {({ labelText }) => (
                  <TextField label={labelText} type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
                )}
              </FormField>

              <FormField label="Max Supply" hintText="Maximum total supply for this token ID. Set on first mint.">
                {({ labelText }) => (
                  <TextField label={labelText} type="number" min="1" value={maxSupply} onChange={(e) => setMaxSupply(e.target.value)} />
                )}
              </FormField>
              {amountExceedsSupply && (
                <div className="notice notice--err">
                  Amount ({parsedAmount}) exceeds max supply ({parsedMaxSupply}).
                </div>
              )}
            </>
          )}

          <FormField label="Non-transferable" hintText="Non-transferable tokens cannot be transferred by the recipient after receiving them. Set on first mint.">
            {() => (
              <div className="flex items-center gap-2">
                <span className="dim no-select">Token:</span>
                <span className="no-select" style={{ color: !soulbound ? 'var(--accent)' : 'var(--dim)' }}>Transferable</span>
                <Switch checked={soulbound} onChange={setSoulbound} />
                <span className="no-select" style={{ color: soulbound ? 'var(--accent)' : 'var(--dim)' }}>Non-transferable</span>
              </div>
            )}
          </FormField>

          <NftPropertiesInput
            value={properties}
            onChange={setProperties}
            label="Properties (JSON)"
            hintText="Optional metadata to attach on first mint. Must be valid JSON."
          />

          <FormField label="Properties Template" hintText={`Token ID to inherit properties from (max ${MAX_TOKEN_ID_LEN} chars).`}>
            {({ labelText }) => (
              <>
                <TextField
                  label={labelText}
                  type="text"
                  value={propertiesTemplate}
                  maxLength={MAX_TOKEN_ID_LEN} onChange={(e) => setPropertiesTemplate(e.target.value.slice(0, MAX_TOKEN_ID_LEN))}
                  placeholder="e.g. base-template"
                />
                {templateError && <div className="notice notice--err">{templateError}</div>}
              </>
            )}
          </FormField>
        </>
      )}

      {error && <div className="notice notice--err">{error}</div>}

      <Button variant="primary" block onClick={handleMint} disabled={!canSubmit}>
        {busy ? 'Minting...' : 'Mint NFT'}
      </Button>
    </div>
  )
}
