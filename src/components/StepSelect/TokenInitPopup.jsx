import { useState, useMemo, useEffect } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function TokenInitPopup({ onClose, onSuccess, aioha, user, contractId, defaultName }) {
  const { run, busy, error } = useContractAction(aioha)
  const [name, setName] = useState(defaultName || '')
  const [symbol, setSymbol] = useState('')
  const [decimals, setDecimals] = useState('0')
  const [maxSupply, setMaxSupply] = useState('')

  const formatMaxSupply = () => {
    if (!maxSupply) return
    const dec = parseInt(decimals, 10)
    if (isNaN(dec) || dec < 0 || dec > 18) return
    const num = parseFloat(maxSupply)
    if (isNaN(num)) return
    setMaxSupply(num.toFixed(dec))
  }

  // When decimals change, reformat maxSupply to show the correct decimal places
  useEffect(() => {
    formatMaxSupply()
  }, [decimals])

  const parsedDecimals = useMemo(() => {
    const dec = parseInt(decimals, 10)
    return isNaN(dec) || dec < 0 || dec > 18 ? null : dec
  }, [decimals])

  const rawMaxSupply = useMemo(() => {
    if (parsedDecimals === null) return null
    const ms = parseFloat(maxSupply)
    if (!maxSupply || isNaN(ms) || ms <= 0) return null
    return Math.round(ms * (10 ** parsedDecimals))
  }, [maxSupply, parsedDecimals])

  const isValid = useMemo(() => {
    if (!name.trim() || !symbol.trim()) return false
    if (parsedDecimals === null) return false
    if (rawMaxSupply === null || rawMaxSupply <= 0) return false
    return true
  }, [name, symbol, parsedDecimals, rawMaxSupply])

  const handleInit = async () => {
    if (!isValid || busy) return
    const payload = {
      name: name.trim(),
      symbol: symbol.trim(),
      decimals: parsedDecimals,
      maxSupply: String(rawMaxSupply),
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

      <FormField label="Token Name" mandatory hintText="The name of your token (e.g. 'My Token').">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </FormField>

      <FormField label="Symbol" mandatory hintText="The ticker symbol for your token (e.g. 'MTK').">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          />
        )}
      </FormField>

      <FormField label="Decimals" mandatory hintText="Number of decimal places (typically 8).">
        {({ labelText }) => (
          <TextField
            label={labelText}
            type="number"
            min="0"
            value={decimals}
            onChange={(e) => setDecimals(e.target.value)}
          />
        )}
      </FormField>

      <FormField label="Max Supply" mandatory hintText="Maximum supply in whole tokens. This will be converted to smallest units based on decimals.">
        {({ labelText }) => (
          <>
            <TextField
              label={labelText}
              type="number"
              min="0"
              step={parsedDecimals > 0 ? (1 / (10 ** parsedDecimals)).toFixed(parsedDecimals) : '1'}
              value={maxSupply}
              onChange={(e) => {
                const val = e.target.value
                if (val !== '' && !/^\d*\.?\d*$/.test(val)) return
                if (parsedDecimals > 0) {
                  const parts = val.split('.')
                  if (parts[1] && parts[1].length > parsedDecimals) return
                } else if (val.includes('.')) { return }
                setMaxSupply(val)
              }}
              onBlur={formatMaxSupply}
            />
            {rawMaxSupply > 0 && parsedDecimals > 0 && (
              <div className="dim mt-1">
                On-chain value: {rawMaxSupply} smallest units ({maxSupply} × 10^{parsedDecimals})
              </div>
            )}
          </>
        )}
      </FormField>

      {error && (
        <div className="notice notice--err">
          {error}
        </div>
      )}

      <Button variant="primary" block onClick={handleInit} disabled={!isValid || busy}>
        {busy ? 'Initializing...' : 'Initialize Token'}
      </Button>
    </div>
  )
}
