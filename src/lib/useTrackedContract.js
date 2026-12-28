import { useContext } from 'preact/hooks'
import { TransactionContext } from '../transactions/context'

/**
 * Wraps aioha.vscCallContract so every successful broadcast is
 * automatically registered in the Recent Transactions panel.
 *
 * Pass the aioha instance in — popups live outside AiohaProvider
 * so we can't call useAioha() here.
 */
export default function useTrackedContract(aioha) {
  const { addTransaction } = useContext(TransactionContext)

  const callContract = async (contractId, action, payload, rcLimit, intents, keyType) => {
    const res = await aioha.vscCallContract(contractId, action, payload, rcLimit, intents, keyType)

    if (res?.success) {
      addTransaction({
        id: res.result,
        status: 'pending',
        startedAt: Date.now(),
        action,
        payload,
      })
    }

    return res
  }

  return { callContract }
}
