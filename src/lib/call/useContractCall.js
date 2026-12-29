import { useContext } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { useAioha } from '@aioha/react-ui'
import { useAccountBalances } from '../../components/terminal/providers/AccountBalanceProvider.jsx'
import { useNetworkType } from '../../components/terminal/providers/NetworkTypeProvider.jsx'
import { TransactionContext } from '../../transactions/context.js'
import { confirmDialog } from '../dialog.js'
import { callOp, costsOf, DEFAULT_RC_LIMIT, depositOps, formatMilli, outputIdOf, planTopUp } from '../funds.js'
import { explainError } from './errors.js'
import { rcLimitFor, simulateCall, simulationLimit } from './simulate.js'

// The simulation cannot see a deposit that is part of the same transaction.
// Our contracts take less than 1000 RC for anything that is paid for.
const RC_LIMIT_WITH_DEPOSIT = 2000

// The node turns calls away from accounts with less.
const MIN_RC = 100

const SYMBOL_KEYS = { hive: 'HIVE', hbd: 'HBD', hbd_savings: 'sHBD' }

/**
 * The one way to call a contract. `send(call, options)`:
 * 1. checks the balance and plans a deposit from Hive for what is missing,
 * 2. simulates the call to find its RC limit, and asks before sending one that would fail,
 * 3. signs everything as one Hive transaction and adds it to the transaction list.
 *
 * call: { contractId, action, payload, intents, rcLimit } - rcLimit only to override the simulation.
 * options: { onLog(text), onStatus(status, result) }
 * Resolves to { success, txId } or { success: false, error, cancelled }.
 */
export default function useContractCall() {
  const { aioha, user } = useAioha()
  const { networkConfig } = useNetworkType()
  const { refresh } = useAccountBalances()
  const { addTransaction } = useContext(TransactionContext)

  const account = (user || '').replace(/^hive:/, '')
  const { assetSymbols, hiveSymbols, graphqlEndpoint, vscNetworkId } = networkConfig

  const shortageOf = ([asset], costs, funds) => {
    const have = funds.magi[asset] + (funds.l1[asset] ?? 0)
    return `You need ${formatMilli(costs[asset] - have)} ${assetSymbols[SYMBOL_KEYS[asset]]} more. You have ${formatMilli(have)} on Magi and Hive together.`
  }

  const send = async (call, { onLog = () => {}, onStatus } = {}) => {
    const { contractId, action, payload, intents = [] } = call
    if (!account) return { success: false, error: 'Connect your wallet first.' }

    try {
      const funds = await refresh({ force: true })
      if (!funds) throw new Error('Your balance could not be loaded. Please try again.')

      const costs = costsOf(intents)
      const { deposit, missing } = planTopUp(costs, funds)
      if (missing.length) throw new Error(shortageOf(missing, costs, funds))

      if (funds.rc < MIN_RC && !deposit.hbd) throw new Error('minimum RC requirement')

      let rcLimit = Number(call.rcLimit) || null
      if (!rcLimit && (deposit.hive || deposit.hbd)) rcLimit = RC_LIMIT_WITH_DEPOSIT
      if (!rcLimit) {
        const simulation = await simulateCall(graphqlEndpoint, {
          account, contractId, action, payload, intents, rcLimit: simulationLimit(funds.rc, costs.hbd),
        })
        if (simulation && !simulation.success) {
          // It ran with all the RC there is, so running out means there is too little.
          const reason = explainError(/cost limit|gas/i.test(simulation.error) ? 'minimum RC requirement' : simulation.error)
          const sendAnyway = await confirmDialog(reason, {
            title: 'This will not work',
            confirmLabel: 'Send anyway',
            cancelLabel: 'Back',
          })
          if (!sendAnyway) return { success: false, cancelled: true, error: reason }
        }
        rcLimit = simulation?.success ? rcLimitFor(simulation.rcUsed) : DEFAULT_RC_LIMIT
      }

      // Planned again, now that it is known how much HBD the RC limit locks.
      const deposits = depositOps(account, planTopUp(costs, funds, rcLimit).deposit, hiveSymbols)
      deposits.forEach(([, { amount }]) => onLog(`Includes a deposit of ${amount} from Hive to Magi`))
      onLog(`RC limit: ${rcLimit}`)
      onLog(aioha.getCurrentProvider() === 'hiveauth' ? 'Please approve in your HiveAuth app' : 'Waiting for your signature')

      const result = deposits.length
        ? await aioha.signAndBroadcastTx(
            [...deposits, callOp(account, { netId: vscNetworkId, contractId, action, payload, rcLimit, intents })],
            KeyTypes.Active,
          )
        : await aioha.vscCallContract(contractId, action, payload, rcLimit, intents, KeyTypes.Active)
      if (!result?.success) return { success: false, error: explainError(result?.error) }

      refresh({ force: true })
      addTransaction({
        id: result.result,
        outputId: outputIdOf(result.result, deposits.length),
        status: 'pending',
        startedAt: Date.now(),
        action,
        payload,
        // Kept to be able to send it again.
        call: { contractId, action, payload, intents },
        onStatus: (status, output) => {
          refresh({ force: true })
          onStatus?.(status, output)
        },
      })
      return { success: true, txId: result.result }
    } catch (error) {
      return { success: false, error: explainError(error) }
    }
  }

  return send
}
