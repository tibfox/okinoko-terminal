import { useContext } from 'preact/hooks'
import { useAccountBalances } from '../components/terminal/providers/AccountBalanceProvider.jsx'
import { getNetworkConfigFromCookie } from '../components/terminal/providers/NetworkTypeProvider.jsx'
import { TransactionContext } from '../transactions/context.js'
import { rcLimitFor, simulateCall, simulationLimit } from './call/simulate.js'

/**
 * Contract calls for popups that send several of them in a row. Successful ones
 * are added to the transaction list.
 *
 * `rcLimit` only counts when the simulation cannot tell: a call may depend on
 * the one before it, which has not been processed yet.
 */
export default function useTrackedContract(aioha) {
  const { addTransaction } = useContext(TransactionContext)
  const { funds } = useAccountBalances()

  const callContract = async (contractId, action, payload, rcLimit, intents, keyType) => {
    const account = aioha.getCurrentUser()
    // The wallet sends the payload as it is, objects included.
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload)
    const simulation = await simulateCall(getNetworkConfigFromCookie().graphqlEndpoint, {
      account, contractId, action, payload: text, intents, rcLimit: simulationLimit(funds?.rc ?? rcLimit),
    })
    const limit = simulation?.success ? rcLimitFor(simulation.rcUsed) : rcLimit

    const result = await aioha.vscCallContract(contractId, action, payload, limit, intents, keyType)
    if (result?.success) {
      addTransaction({ id: result.result, status: 'pending', startedAt: Date.now(), action, payload })
    }
    return result
  }

  return { callContract }
}
