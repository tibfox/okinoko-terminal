import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { useAccountBalances } from '../components/terminal/providers/AccountBalanceProvider.jsx'
import { PopupContext } from '../popup/context.js'
import { playChime } from './beep.js'
import { findIssues } from './call/checks.js'
import { explainError } from './call/errors.js'
import { buildCall } from './call/payload.js'
import useContractCall from './call/useContractCall.js'

const LOG_KEY = 'terminalLogs'

const readLogs = () => {
  try {
    return JSON.parse(sessionStorage.getItem(LOG_KEY)) ?? []
  } catch {
    return []
  }
}

// Shown once signed: the result only arrives with a later block.
const SENT_MESSAGES = {
  g_create: ['Game Creation Pending', 'Your game will be created with the next block.'],
  g_move: ['Move Submitted', 'Your move will be processed with the next block.'],
  g_swap: ['Move Submitted', 'Your move will be processed with the next block.'],
}

/**
 * State of a form that ends in one contract call: what is missing, the preview,
 * the log and the send button. onError(reason) is for screens without the log.
 */
export default function useExecuteHandler({ contract, fn, params, ticketPrice, onTransactionSigned, onError }) {
  const { openPopup, closePopup } = useContext(PopupContext)
  const { aioha, user } = useAioha()
  const { funds, spendable } = useAccountBalances()
  const sendCall = useContractCall()

  const [pending, setPending] = useState(false)
  const [logs, setLogs] = useState(readLogs)
  // Parameters of a call that waits for the user to log in.
  const [waitingParams, setWaitingParams] = useState(null)

  const log = (text) =>
    setLogs((prev) => {
      const next = [...prev, text]
      sessionStorage.setItem(LOG_KEY, JSON.stringify(next))
      return next
    })

  const issuesOf = (values) => findIssues(fn, values, spendable, { ticketPrice })
  const issues = issuesOf(params)

  const fail = (reason) => {
    playChime('failure')
    log(`✘ ${reason}`)
    onError?.(reason)
  }

  const execute = async (values) => {
    const [firstIssue] = issuesOf(values)
    if (!contract || firstIssue) {
      fail(firstIssue ?? 'Choose a contract first.')
      return false
    }

    onError?.(null)
    setPending(true)
    const usesHiveAuth = aioha.getCurrentProvider() === 'hiveauth'
    log(usesHiveAuth ? '▶ Please approve in your HiveAuth app' : '▶ Waiting for your signature')
    if (usesHiveAuth) {
      openPopup({ title: 'Approve in HiveAuth', body: 'Please confirm the transaction in your HiveAuth app.' })
    }

    const call = { contractId: contract.vscId, ...buildCall(fn, values), rcLimit: values?.rcLimit }
    const result = await sendCall(call, {
      onLog: log,
      onStatus: (status, output) => {
        if (status !== 'success') return fail(explainError(output))
        playChime('success')
        log('⬢ Done. The contract has accepted it.')
        if (output) log(`🗒 Result: ${output}`)
      },
    })
    if (usesHiveAuth) closePopup()
    setPending(false)

    if (!result.success) {
      // Whoever went back from the warning has just read why.
      if (result.cancelled) log(`✘ ${result.error}`)
      else fail(result.error)
      return false
    }

    playChime('sent')
    log(`⬢ Sent: ${result.txId}`)
    log('⧖ Waiting for Magi to process it…')
    const [title, body] = SENT_MESSAGES[call.action] ?? []
    if (title) openPopup({ title, body })
    onTransactionSigned?.(call.action, result.txId)
    return true
  }

  // The function of the latest render knows the current user and balance.
  const executeRef = useRef(null)
  executeRef.current = execute

  useEffect(() => {
    if (!user || !funds || !waitingParams) return
    setWaitingParams(null)
    executeRef.current(waitingParams)
  }, [user, funds, waitingParams])

  const handleSend = async (overrides = null) => {
    const values = { ...params, ...overrides }
    if (user) return execute(values)
    setWaitingParams(values)
    return false
  }

  const preview = useMemo(() => {
    if (!fn || !contract) return '{}'
    const { intents, ...call } = buildCall(fn, params)
    return JSON.stringify({
      contract_id: contract.vscId,
      ...call,
      ...(intents.length > 0 && { intents }),
      rc_limit: Number(params?.rcLimit) || 'auto',
    })
  }, [contract, fn, params])

  return {
    logs,
    pending,
    preview,
    issues,
    isReady: issues.length === 0,
    balances: spendable,
    handleSend,
    loginRequired: waitingParams !== null,
    clearPendingTransaction: () => setWaitingParams(null),
  }
}
