import { useEffect, useMemo, useState } from 'preact/hooks'
import contractsCfg from '../../data/contracts'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import { useAioha } from '@aioha/react-ui'
import ExecuteForm from './ExecuteForm.jsx'
import ExecutePreview from './ExecutePreview.jsx'
import useExecuteHandler from '../../lib/useExecuteHandler.js'
import Button from '../ui/Button.jsx'
import { loadPendingTx } from '../../lib/txBridge.js'
import ResumedTransactionBanner from '../common/ResumedTransactionBanner.jsx'
import { useLogin } from '../common/LoginProvider.jsx'
import ActionBar from '../ui/ActionBar.jsx'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import SplitView from '../ui/SplitView.jsx'
import { gql, useQuery } from '@urql/preact'

const LOTTERY_VSC_ID = 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7'
const DAO_VSC_ID = 'vsc1Ba9AyyUcMnYVoDVsjoJztnPFHNxQwWBPsb'
const LOTTERY_TICKET_QUERY = gql`
  query LotteryTicketEstimate($id: numeric!) {
    oki_lottery_v2_active(where: { id: { _eq: $id } }) {
      id
      ticket_price
    }
  }
`

const sortContracts = (list = []) =>
  [...list].sort((a, b) => {
    const aIndex = a.sortIndex ?? Number.MAX_SAFE_INTEGER
    const bIndex = b.sortIndex ?? Number.MAX_SAFE_INTEGER
    if (aIndex !== bIndex) return aIndex - bIndex
    return (a.name || '').localeCompare(b.name || '')
  })


export default function StepExecute({
  contractId,
  fnName,
  params,
  setParams,
  setStep,
}) {
  const { user } = useAioha()
  const isMobile = useDeviceBreakpoint()
  const [activePage, setActivePage] = useState('form')
  const [resumedTx, setResumedTx] = useState(null)
  const [assetSharesValid, setAssetSharesValid] = useState(true)
  const { openLogin } = useLogin()

  // ✅ load pending tx only after everything mounts
  useEffect(() => {
    setTimeout(() => {
      const pendingTx = loadPendingTx()
      if (pendingTx) {
        console.log('[AIOHA][TX] Resuming TX after HiveAuth redirect', pendingTx)
        setResumedTx(pendingTx)
      }
    }, 800) // wait briefly to ensure user/session ready
  }, [])

  const sortedContracts = useMemo(
    () => sortContracts(contractsCfg.contracts || []),
    []
  )

  const contract = useMemo(
    () => sortedContracts.find((c) => c.vscId === contractId),
    [contractId, sortedContracts]
  )

  const fn = useMemo(
    () => contract?.functions?.find((f) => f.name === fnName),
    [contract, fnName]
  )

  // Initialize params with default values when fn changes
  useEffect(() => {
    if (!fn?.parameters?.length || !setParams) return
    const defaults = {}
    fn.parameters.forEach((p) => {
      if (p.default !== undefined) {
        defaults[p.name] = p.default
      }
    })
    if (Object.keys(defaults).length > 0) {
      setParams((prev) => ({ ...defaults, ...prev }))
    }
  }, [fn, setParams])

  const isJoinLottery = fn?.name === 'join_lottery'
  const lotteryIdParam = useMemo(
    () =>
      fn?.parameters?.find(
        (p) => (p.payloadName || '').toLowerCase() === 'lotteryid'
      ) || null,
    [fn]
  )
  const lotteryIdValue =
    params?.[lotteryIdParam?.name] ??
    params?.[lotteryIdParam?.payloadName || lotteryIdParam?.name]
  const lotteryIdNumber =
    lotteryIdValue === '' || lotteryIdValue === null || lotteryIdValue === undefined
      ? null
      : Number(lotteryIdValue)
  const [{ data: ticketData }] = useQuery({
    query: LOTTERY_TICKET_QUERY,
    variables:
      isJoinLottery && Number.isFinite(lotteryIdNumber) ? { id: lotteryIdNumber } : undefined,
    pause: !isJoinLottery || !Number.isFinite(lotteryIdNumber),
    requestPolicy: 'cache-and-network',
  })
  const ticketPrice = useMemo(() => {
    const entry = ticketData?.oki_lottery_v2_active?.[0]
    const price = Number(entry?.ticket_price)
    return Number.isFinite(price) ? price : null
  }, [ticketData])

  const winnerSharesSum = useMemo(() => {
    if (fn?.name !== 'create_lottery') return null
    const shareParam =
      fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === 'winnershares') ||
      fn?.parameters?.find((p) => String(p.name || '').toLowerCase().includes('winner shares'))
    if (!shareParam) return null
    const rawVal = params?.[shareParam.name] ?? params?.[shareParam.payloadName || shareParam.name] ?? ''
    const list = String(rawVal)
      .split(/[;,]/)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0)
    if (!list.length) return { sum: 0, hasShares: false }
    return { sum: list.reduce((acc, n) => acc + n, 0), hasShares: true }
  }, [fn, params])

  const donationStatus = useMemo(() => {
    if (fn?.name !== 'create_lottery') return null
    const donationAccountParam =
      fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === 'donationaccount') ||
      fn?.parameters?.find((p) => String(p.name || '').toLowerCase().includes('donation account'))
    const donationPercentParam =
      fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === 'donationpercent') ||
      fn?.parameters?.find((p) => String(p.name || '').toLowerCase().includes('donation percent'))
    const accountVal =
      params?.[donationAccountParam?.name] ??
      params?.[donationAccountParam?.payloadName || donationAccountParam?.name] ??
      ''
    const percentVal =
      params?.[donationPercentParam?.name] ??
      params?.[donationPercentParam?.payloadName || donationPercentParam?.name] ??
      ''
    const normalizedAccount = String(accountVal || '')
      .trim()
      .replace(/^hive:/i, '')
      .replace(/^:+/, '')
      .trim()
    const hasAccount = normalizedAccount !== ''
    const percentNum = parseFloat(String(percentVal).replace(',', '.'))
    const hasPercent = Number.isFinite(percentNum) && percentNum > 0
    return { hasAccount, hasPercent }
  }, [fn, params])

  const lotteryRangeStatus = useMemo(() => {
    if (fn?.name !== 'create_lottery') return null
    const burnParam =
      fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === 'burnpercent') ||
      fn?.parameters?.find((p) => String(p.name || '').toLowerCase().includes('burn percent'))
    const donationParam =
      fn?.parameters?.find((p) => (p.payloadName || '').toLowerCase() === 'donationpercent') ||
      fn?.parameters?.find((p) => String(p.name || '').toLowerCase().includes('donation percent'))
    const burnVal =
      params?.[burnParam?.name] ??
      params?.[burnParam?.payloadName || burnParam?.name] ??
      ''
    const donationVal =
      params?.[donationParam?.name] ??
      params?.[donationParam?.payloadName || donationParam?.name] ??
      ''
    const burnStr = String(burnVal ?? '').trim()
    const donationStr = String(donationVal ?? '').trim()
    const burnNum = parseFloat(burnStr.replace(',', '.'))
    const donationNum = parseFloat(donationStr.replace(',', '.'))
    const burnMax = burnParam?.max
    const burnMin = burnParam?.min
    const donationMax = donationParam?.max
    const donationMin = donationParam?.min
    const burnValid =
      burnStr === '' ||
      (!Number.isNaN(burnNum) &&
        (burnMin === undefined || burnNum >= burnMin) &&
        (burnMax === undefined || burnNum <= burnMax))
    const donationValid =
      donationStr === '' ||
      (!Number.isNaN(donationNum) &&
        (donationMin === undefined || donationNum >= donationMin) &&
        (donationMax === undefined || donationNum <= donationMax))
    return { burnValid, donationValid }
  }, [fn, params])

  const {
    logs,
    pending,
    jsonPreview,
    handleSend,
    allMandatoryFilled,
    describeMissing,
    loginRequired,
    clearPendingTransaction,
  } = useExecuteHandler({ contract, fn, params, setParams, resumedTx })

  // A call cannot be prepared or sent without a wallet: ask for one, and go
  // back to the contracts when the user declines.
  useEffect(() => {
    if (user) return
    openLogin({
      onCancel: () => {
        clearPendingTransaction()
        setStep(1)
      },
    })
  }, [user, loginRequired])

  const sharesValid =
    winnerSharesSum === null ||
    (winnerSharesSum.hasShares && winnerSharesSum.sum <= 100)
  const donationValid =
    donationStatus === null ||
    (donationStatus.hasAccount && donationStatus.hasPercent) ||
    (!donationStatus.hasAccount && !donationStatus.hasPercent)
  const rangesValid =
    lotteryRangeStatus === null ||
    (lotteryRangeStatus.burnValid && lotteryRangeStatus.donationValid)
  const intentAmountValid = useMemo(() => {
    const intentParam = fn?.parameters?.find((p) => p.type === 'vscIntent')
    if (!intentParam) return true
    const intentVal = params?.[intentParam.name]

    // If intent is optional and not filled, it's valid
    if (!intentParam.mandatory && (!intentVal || (typeof intentVal === 'object' && !intentVal.amount && !intentVal.hive && !intentVal.hbd))) {
      return true
    }

    // Check if it's a multi-intent (object with asset keys like { hive: "0.300", hbd: "1.000" })
    if (intentVal && typeof intentVal === 'object' && !intentVal.amount) {
      // Multi-intent: check if at least one asset has a valid amount > 0
      const amounts = Object.values(intentVal)
      return amounts.some(val => {
        const amount = parseFloat(String(val ?? '').replace(',', '.'))
        return Number.isFinite(amount) && amount > 0
      })
    }

    // Single intent: check amount property
    const amount = parseFloat(String(intentVal?.amount ?? '').replace(',', '.'))
    return Number.isFinite(amount) && amount > 0
  }, [fn, params])
  const ticketEstimateValid = useMemo(() => {
    if (!isJoinLottery) return true
    if (!ticketPrice || !Number.isFinite(ticketPrice)) return false
    const intentParam = fn?.parameters?.find((p) => p.type === 'vscIntent')
    if (!intentParam) return false
    const intentVal = params?.[intentParam.name]
    const amount = parseFloat(String(intentVal?.amount ?? '').replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0) return false
    return Math.floor(amount / ticketPrice) > 0
  }, [fn, params, isJoinLottery, ticketPrice])
  const isSendEnabled =
    allMandatoryFilled &&
    !pending &&
    sharesValid &&
    donationValid &&
    rangesValid &&
    intentAmountValid &&
    ticketEstimateValid &&
    assetSharesValid

  const handleSendAndForward = async () => {
    if (isMobile && activePage !== 'preview') {
      setActivePage('preview')
    }
    if (!isSendEnabled) return
    const sent = await handleSend()
    if (sent && (contract?.vscId === LOTTERY_VSC_ID || contract?.vscId === DAO_VSC_ID)) {
      setParams({})
    }
  }

  return (
    <TerminalWindow title="Input & Execute Function">
      <ResumedTransactionBanner tx={resumedTx} />
      <SplitView
        cookie="stepExecuteDivider"
        tabs={[
          { id: 'form', label: 'Input' },
          { id: 'preview', label: 'Preview & Logs' },
        ]}
        activeTab={activePage}
        onTabChange={setActivePage}
        left={
          <ExecuteForm
            user={user}
            contract={contract}
            fn={fn}
            params={params}
            setParams={setParams}
            pending={pending}
            onSend={handleSend}
            setStep={setStep}
            allMandatoryFilled={allMandatoryFilled}
            setAssetSharesValid={setAssetSharesValid}
            describeMissing={describeMissing}
          />
        }
        right={<ExecutePreview jsonPreview={jsonPreview} logs={logs} />}
      />
      <ActionBar>
        <Button onClick={() => setStep(1)}>&lt; Back</Button>
        <Button variant="primary" onClick={handleSendAndForward} disabled={!isSendEnabled}>
          {pending ? 'Sending...' : 'Send >'}
        </Button>
      </ActionBar>
    </TerminalWindow>
  )
}
