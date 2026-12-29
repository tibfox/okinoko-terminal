import { useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { DAO_CONTRACT } from '../../data/contracts'
import { explainError } from '../../lib/call/errors.js'
import useContractCall from '../../lib/call/useContractCall.js'
import { notify } from '../../lib/dialog.js'
import { useLogin } from '../common/LoginProvider.jsx'

// The indexer follows the chain with a small delay.
const INDEXER_DELAY_MS = 4000

/**
 * Sends one of the calls from lib/dao/calls.js.
 * `busy` is the action that is on its way, from the signature until Magi has processed it.
 */
export default function useDaoAction(onChanged) {
  const { user } = useAioha()
  const { openLogin } = useLogin()
  const sendCall = useContractCall()
  const [busy, setBusy] = useState(null)

  const run = async (call) => {
    if (!user) {
      openLogin()
      return false
    }
    setBusy(call.action)
    const { success, cancelled, error } = await sendCall({ contractId: DAO_CONTRACT.vscId, ...call }, {
      onStatus: (status, output) => {
        setBusy(null)
        if (status !== 'success') notify(explainError(output), { title: 'That did not work' })
        setTimeout(onChanged, INDEXER_DELAY_MS)
      },
    })
    if (!success) {
      setBusy(null)
      if (!cancelled) notify(error, { title: 'Not sent' })
    }
    return success
  }

  return { run, busy }
}
