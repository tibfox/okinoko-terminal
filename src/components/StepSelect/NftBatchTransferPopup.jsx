import { useState, useMemo } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import TextField from '../ui/TextField.jsx'
import FormField from '../ui/FormField.jsx'
import NftImage from '../common/NftImage.jsx'
import useTrackedContract from '../../lib/useTrackedContract.js'
import { normalizeReceiver } from '../../lib/tokenFormat.js'
import Button from '../ui/Button.jsx'

const modeBtn = (active) => ({
  padding: '4px 10px',
  cursor: 'pointer',
  background: active ? 'var(--accent)' : 'transparent',
  color: active ? 'var(--on-accent)' : 'var(--dim)',
  border: 'none',
  fontSize: 'var(--fs)',
  fontFamily: 'var(--font)',
  letterSpacing: '0.03em',
})

export default function NftBatchTransferPopup({ onClose, onSuccess, aioha, user, contractId, userNfts, collectionInfo, nftImageUrls, baseUri }) {
  const { callContract } = useTrackedContract(aioha)
  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : ''
  const [recipientMode, setRecipientMode] = useState('same') // 'same' | 'individual'
  const [to, setTo] = useState('hive:')
  const [selected, setSelected] = useState(() =>
    (userNfts || []).map((n) => ({
      tokenId: n.tokenId, balance: n.balance, isUnique: n.isUnique,
      amount: '', checked: false, to: 'hive:',
      contractId: n.contractId,
    }))
  )
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState(null)

  const toggleChecked = (idx) => {
    const updated = [...selected]
    const wasChecked = updated[idx].checked
    updated[idx] = { ...updated[idx], checked: !wasChecked, amount: !wasChecked ? (updated[idx].isUnique ? '1' : '1') : '' }
    setSelected(updated)
  }

  const updateAmount = (idx, val) => {
    const updated = [...selected]
    updated[idx] = { ...updated[idx], amount: val }
    setSelected(updated)
  }

  const updateTo = (idx, val) => {
    const updated = [...selected]
    updated[idx] = { ...updated[idx], to: normalizeReceiver(val) }
    setSelected(updated)
  }

  const checkedEntries = selected.filter((s) => s.checked)

  const validation = useMemo(() => {
    if (checkedEntries.length === 0) return { valid: false, error: null }

    if (recipientMode === 'same') {
      const receiverName = to.startsWith('hive:') ? to.slice(5) : to
      if (!receiverName.trim() || receiverName.length < 3) return { valid: false, error: receiverName.trim() ? 'Username too short' : null }
    }

    for (const e of checkedEntries) {
      const amt = parseInt(e.amount, 10)
      if (isNaN(amt) || amt <= 0) return { valid: false, error: `Invalid amount for ${e.tokenId}` }
      if (amt > e.balance) return { valid: false, error: `Amount exceeds balance for ${e.tokenId}` }

      if (recipientMode === 'individual') {
        const name = e.to.startsWith('hive:') ? e.to.slice(5) : e.to
        if (!name.trim() || name.length < 3) return { valid: false, error: name.trim() ? `Recipient too short for ${e.tokenId}` : null }
      }
    }
    return { valid: true, error: null }
  }, [to, checkedEntries, recipientMode])

  const handleTransfer = async () => {
    if (!validation.valid || isProcessing) return
    setIsProcessing(true)
    setError(null)

    try {
      if (recipientMode === 'same') {
        const ids = checkedEntries.map((e) => e.tokenId)
        const amounts = checkedEntries.map((e) => parseInt(e.amount, 10))
        const payload = { from: hiveAccount, to: to.trim(), ids, amounts, data: '' }
        const res = await callContract(contractId, 'safeBatchTransferFrom', payload, 10000, [], KeyTypes.Active)
        if (res?.success) { onSuccess?.(); onClose() }
        else setError(res?.error || 'Transaction failed')
      } else {
        // Individual mode: if every NFT targets the same recipient, use a single
        // safeBatchTransferFrom; otherwise issue one safeTransferFrom per NFT.
        const recipients = checkedEntries.map((e) => e.to.trim())
        const allSame = recipients.every((r) => r === recipients[0])
        if (allSame && checkedEntries.length > 1) {
          const ids = checkedEntries.map((e) => e.tokenId)
          const amounts = checkedEntries.map((e) => parseInt(e.amount, 10))
          const payload = { from: hiveAccount, to: recipients[0], ids, amounts, data: '' }
          const res = await callContract(contractId, 'safeBatchTransferFrom', payload, 10000, [], KeyTypes.Active)
          if (res?.success) { onSuccess?.(); onClose() }
          else setError(res?.error || 'Transaction failed')
        } else {
          let allOk = true
          for (const e of checkedEntries) {
            const payload = {
              from: hiveAccount,
              to: e.to.trim(),
              id: e.tokenId,
              amount: parseInt(e.amount, 10),
              data: '',
            }
            const res = await callContract(contractId, 'safeTransferFrom', payload, 10000, [], KeyTypes.Active)
            if (!res?.success) {
              setError(`Failed for ${e.tokenId} → ${e.to.trim()}: ${res?.error || 'Transaction failed'}`)
              allOk = false
              break
            }
          }
          if (allOk) { onSuccess?.(); onClose() }
        }
      }
    } catch (err) {
      setError(err.message || 'Unknown error')
    } finally {
      setIsProcessing(false)
    }
  }

  const canSubmit = validation.valid && !isProcessing

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} — Batch Transfer
      </div>

      {/* Recipient mode toggle */}
      <div className="flex items-center gap-2">
        <span className="dim">Recipients:</span>
        <span className="flex line">
          <span onClick={() => setRecipientMode('same')} style={modeBtn(recipientMode === 'same')}>Same</span>
          <span onClick={() => setRecipientMode('individual')} style={{ ...modeBtn(recipientMode === 'individual'), borderLeft: '1px solid var(--line)' }}>Individual</span>
        </span>
      </div>

      {/* Shared recipient field (same mode only) */}
      {recipientMode === 'same' && (
        <FormField label="Recipient" mandatory hintText="The Hive username to send tokens to.">
          {({ labelText }) => (
            <TextField
              label={labelText}
              type="text"
              value={to}
              onChange={(e) => setTo(normalizeReceiver(e.target.value))}
              placeholder="hive:username"
            />
          )}
        </FormField>
      )}

      <div className="dim mt-1">
        Select tokens to transfer:
      </div>

      {selected.map((s, idx) => (
        <div
          key={s.tokenId}
          className="col pointer" style={{ gap: s.checked && recipientMode === 'individual' ? '0.3rem' : 0, padding: '0.4rem 0.5rem', border: `1px solid ${s.checked ? 'var(--line-strong)' : 'var(--line)'}`, background: s.checked ? 'var(--raise-soft)' : 'transparent' }}
        >
          <div onClick={() => toggleChecked(idx)} className="flex items-center gap-2">
            <input type="checkbox" checked={s.checked} readOnly className="pointer" style={{ accentColor: 'var(--accent)' }} />
            <NftImage contractId={s.contractId} tokenId={s.tokenId} nftImageUrls={nftImageUrls} baseUri={baseUri} mode="avatar" />
            <span className="grow accent">
              {s.tokenId}
            </span>
            {!s.isUnique && (
              <span className="dim">
                bal: {s.balance}
              </span>
            )}
            {s.checked && !s.isUnique && (
              <input
                type="number"
                min="1"
                max={s.balance}
                value={s.amount}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => updateAmount(idx, e.target.value)}
                className="raise line accent right" style={{ width: '60px', padding: '0.2rem 0.3rem' }}
              />
            )}
          </div>
          {/* Individual recipient field */}
          {s.checked && recipientMode === 'individual' && (
            <div onClick={(e) => e.stopPropagation()} style={{ paddingLeft: '1.5rem' }}>
              <TextField
                label="Recipient"
                type="text"
                value={s.to}
                onChange={(e) => updateTo(idx, e.target.value)}
                placeholder="hive:username"
              />
            </div>
          )}
        </div>
      ))}

      {selected.length === 0 && (
        <div className="dim" style={{ padding: '0.5rem 0' }}>
          No tokens in this collection.
        </div>
      )}

      {(error || validation.error) && (
        <div className="notice notice--err">
          {error || validation.error}
        </div>
      )}

      <Button variant="primary" block onClick={handleTransfer} disabled={!canSubmit}>
        {isProcessing ? 'Transferring...' : `Transfer ${checkedEntries.length} Token${checkedEntries.length !== 1 ? 's' : ''}`}
      </Button>
    </div>
  )
}
