import { useState } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { explainError } from './call/errors.js'

/**
 * Sign and broadcast Hive operations, with the active key unless told otherwise.
 * `ops` may be an async function that returns them; what it throws is shown as error.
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
      const result = await aioha.signAndBroadcastTx(typeof ops === 'function' ? await ops() : ops, keyType)
      if (result?.success) onSuccess(result.result)
      else setError(explainError(result?.error))
    } catch (err) {
      setError(explainError(err))
    } finally {
      setNeedsApproval(false)
      setBusy(false)
    }
  }

  return { broadcast, busy, error, needsApproval }
}
