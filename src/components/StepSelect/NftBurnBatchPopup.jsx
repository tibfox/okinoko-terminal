import { useState, useMemo } from 'preact/hooks'
import NftImage from '../common/NftImage.jsx'
import useContractAction from '../../lib/useContractAction.js'
import Button from '../ui/Button.jsx'

export default function NftBurnBatchPopup({ onClose, onSuccess, aioha, user, contractId, userNfts, collectionInfo, nftImageUrls, baseUri }) {
  const { run, busy, error } = useContractAction(aioha)
  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : ''
  const [selected, setSelected] = useState(() =>
    (userNfts || []).map((n) => ({
      tokenId: n.tokenId, balance: n.balance, isUnique: n.isUnique,
      amount: '', checked: false, contractId: n.contractId,
    }))
  )

  const toggleChecked = (idx) => {
    const updated = [...selected]
    const wasChecked = updated[idx].checked
    updated[idx] = { ...updated[idx], checked: !wasChecked, amount: !wasChecked ? String(updated[idx].balance) : '' }
    setSelected(updated)
  }

  const updateAmount = (idx, val) => {
    const updated = [...selected]
    updated[idx] = { ...updated[idx], amount: val }
    setSelected(updated)
  }

  const checkedEntries = selected.filter((s) => s.checked)

  const validation = useMemo(() => {
    if (checkedEntries.length === 0) return { valid: false, error: null }
    for (const e of checkedEntries) {
      const amt = parseInt(e.amount, 10)
      if (isNaN(amt) || amt <= 0) return { valid: false, error: `Invalid amount for ${e.tokenId}` }
      if (amt > e.balance) return { valid: false, error: `Amount exceeds balance for ${e.tokenId}` }
    }
    return { valid: true, error: null }
  }, [checkedEntries])

  const handleBurnBatch = async () => {
    if (!validation.valid || busy) return
    const ids = checkedEntries.map((e) => e.tokenId)
    const amounts = checkedEntries.map((e) => parseInt(e.amount, 10))

    const payload = {
      from: hiveAccount,
      ids,
      amounts,
    }
    await run(contractId, 'burnBatch', payload, {
      onSuccess: () => {
        onSuccess?.()
        onClose()
      },
    })
  }

  const canSubmit = validation.valid && !busy

  return (
    <div className="form">
      <div className="dim mb-1">
        {collectionInfo?.symbol || '???'} — Batch Burn
      </div>

      <div className="dim">
        Select tokens to burn:
      </div>

      {selected.map((s, idx) => (
        <div
          key={s.tokenId}
          onClick={() => toggleChecked(idx)}
          className="flex items-center gap-2 pointer" style={{ padding: '0.4rem 0.5rem', border: `1px solid ${s.checked ? 'var(--err)' : 'var(--line)'}`, background: s.checked ? 'var(--err-soft)' : 'transparent' }}
        >
          <input type="checkbox" checked={s.checked} readOnly className="pointer" style={{ accentColor: 'var(--err)' }} />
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

      <Button variant="primary" block onClick={handleBurnBatch} disabled={!canSubmit}>
        {busy ? 'Burning...' : `Burn ${checkedEntries.length} Token${checkedEntries.length !== 1 ? 's' : ''}`}
      </Button>
    </div>
  )
}
