import { useCallback, useState } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { explainError } from './call/errors.js'
import useTrackedContract from './useTrackedContract.js'

const DEFAULT_RC_LIMIT = 10000

/**
 * Submit state for a popup that ends in one contract call.
 *
 *   const { run, busy, error } = useContractAction(aioha)
 *   run(contractId, 'burn', { amount }, { onSuccess })
 *
 * Calls are signed with the active key. `error` holds the message to show;
 * onSuccess only runs when the wallet reports a successful broadcast.
 */
export default function useContractAction(aioha) {
  const { callContract } = useTrackedContract(aioha)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = useCallback(
    async (contractId, action, payload, { rcLimit = DEFAULT_RC_LIMIT, onSuccess } = {}) => {
      setBusy(true)
      setError(null)
      try {
        const res = await callContract(contractId, action, payload, rcLimit, [], KeyTypes.Active)
        if (res?.success) {
          await onSuccess?.(res)
          return true
        }
        setError(explainError(res?.error))
      } catch (err) {
        setError(explainError(err))
      } finally {
        setBusy(false)
      }
      return false
    },
    [callContract],
  )

  return { run, busy, error, setError }
}
