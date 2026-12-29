import { useState } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'

/**
 * Sign and broadcast Hive operations, with the active key unless told otherwise.
 * `needsApproval` is true while HiveAuth waits for the phone.
 */
export default function useBroadcast(aioha, keyType = KeyTypes.Active) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [needsApproval, setNeedsApproval] = useState(false)

  const broadcast = async (ops, onSuccess) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setNeedsApproval(aioha.getCurrentProvider?.() === 'hiveauth')
    try {
      const result = await aioha.signAndBroadcastTx(ops, keyType)
      if (result?.success) onSuccess(result.result)
      else setError(result?.error || 'Transaction failed')
    } catch (err) {
      setError(err.message || 'Unknown error')
    } finally {
      setNeedsApproval(false)
      setBusy(false)
    }
  }

  return { broadcast, busy, error, needsApproval }
}
