import { useCallback, useEffect, useMemo, useState } from 'preact/hooks'
import contractsCfg from '../../data/contracts'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import Button from '../ui/Button.jsx'
import ContractGrid from './ContractGrid.jsx'
import ContractDetails from './ContractDetails.jsx'
import ActionBar from '../ui/ActionBar.jsx'
import SplitView from '../ui/SplitView.jsx'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { useAioha } from '@aioha/react-ui'

const STORAGE_KEY = 'stepSelectActivePage'
const DAO_VSC_ID = 'vsc1Ba9AyyUcMnYVoDVsjoJztnPFHNxQwWBPsb'
const LOTTERY_VSC_ID = 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7'
const TOKEN_VSC_ID = 'vsc1PLACEHOLDER_TOKENS'
const DAO_PROPOSAL_PREFILL_KEY = 'daoProposalProjectId'

const sortContracts = (list = []) =>
  [...list].sort((a, b) => {
    const aIndex = a.sortIndex ?? Number.MAX_SAFE_INTEGER
    const bIndex = b.sortIndex ?? Number.MAX_SAFE_INTEGER
    if (aIndex !== bIndex) return aIndex - bIndex
    return (a.name || '').localeCompare(b.name || '')
  })

const getStoredPage = () => {
  if (typeof window === 'undefined') return 'list'
  return sessionStorage.getItem(STORAGE_KEY) || 'list'
}

export default function StepSelect({
  contractId,
  setContractId,
  fnName,
  setFnName,
  setParams,
  setStep,
  deepLink,
  clearDeepLink,
}) {
  const contracts = useMemo(() => {
    const isDev = import.meta.env.DEV
    const filtered = (contractsCfg.contracts || []).filter(contract => {
      // Show all contracts in dev mode, but filter out devOnly contracts in production
      if (contract.devOnly && !isDev) {
        return false
      }
      return true
    })
    return sortContracts(filtered)
  }, [])
  const { user } = useAioha()
  const isMobile = useDeviceBreakpoint()
  const [activePage, setActivePage] = useState(getStoredPage)
  const [backOverride, setBackOverride] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    sessionStorage.setItem(STORAGE_KEY, activePage)
  }, [activePage])

  const normalizedUser = (user || '').replace(/^hive:/i, '').toLowerCase()
  const hiveUser = normalizedUser ? `hive:${normalizedUser}` : ''

  const selectedContract = useMemo(
    () => contracts.find((c) => c.vscId === contractId),
    [contracts, contractId]
  )

  const selectedFunction = useMemo(
    () => selectedContract?.functions?.find((f) => f.name === fnName),
    [selectedContract, fnName]
  )
  const isDaoContract = selectedContract?.vscId === DAO_VSC_ID
  const isLotteryContract = selectedContract?.vscId === LOTTERY_VSC_ID
  const isTokenContract = selectedContract?.vscId === TOKEN_VSC_ID

  const handleCreateDao = useCallback(() => {
    setContractId(DAO_VSC_ID)
    setFnName('project_create')
    setStep(2)
  }, [setContractId, setFnName, setStep])

  const handleCreateProposal = useCallback((projectId, daoSettings) => {
    setContractId(DAO_VSC_ID)
    setFnName('proposal_create')
    // Use project_id from daoSettings if available, otherwise use passed projectId
    const pid = daoSettings?.project_id ?? projectId
    const numericPid = Number(pid)
    if (Number.isFinite(numericPid)) {
      try {
        sessionStorage.setItem(DAO_PROPOSAL_PREFILL_KEY, String(numericPid))
      } catch {}
      const newParams = {
        'Project Id': numericPid,
        projectId: numericPid,
      }
      // Pre-fill DAO default values if available
      if (daoSettings) {
        const duration = Number(daoSettings.proposal_duration_hours)
        if (Number.isFinite(duration) && duration > 0) {
          newParams['Custom Duration (hours)'] = duration
          newParams.duration = duration
        }
        const proposalCost = Number(daoSettings.proposal_cost) || 0
        const asset = (daoSettings.funds_asset || 'HIVE').toUpperCase()
        newParams.vscIntent = { amount: proposalCost, asset }
      }
      setParams((prev) => ({
        ...prev,
        ...newParams,
      }))
    }
    setStep(2)
  }, [setContractId, setFnName, setParams, setStep])

  const handleNext = () => {
    if (!selectedContract) return

    if (isMobile && !selectedFunction) {
      setActivePage('details')
      return
    }

    const nextStep = selectedFunction?.parse === 'game' ? 3 : 2
    setStep(nextStep)
  }

  const mobileTabs = useMemo(() => {
    const detailsLabel = isDaoContract
      ? 'DAO'
      : isLotteryContract
        ? 'Lottery'
        : isTokenContract
          ? 'Tokens'
          : selectedContract?.functions?.[0]?.parse === 'game'
            ? 'Games'
            : 'Functions'

    return [
      { id: 'list', label: 'Contracts' },
      {
        id: 'details',
        label: detailsLabel,
      },
    ]
  }, [isDaoContract, isLotteryContract, isTokenContract, selectedContract])

  // The DAO and token views carry their own actions, there is no "next" from them.
  const hidesNext = (isDaoContract || isTokenContract) && !selectedFunction && !isMobile

  return (
    <TerminalWindow title="Contract Registry">
      <SplitView
        cookie="stepSelectDivider"
        defaultPosition={0.36}
        tabs={mobileTabs}
        activeTab={activePage}
        onTabChange={setActivePage}
        left={
          <ContractGrid
            contracts={contracts}
            contractId={contractId}
            setContractId={setContractId}
            setFnName={setFnName}
          />
        }
        right={
          <ContractDetails
            isMobile={isMobile}
            selectedContract={selectedContract}
            selectedFunction={selectedFunction}
            fnName={fnName}
            setFnName={setFnName}
            setParams={setParams}
            setStep={setStep}
            setContractId={setContractId}
            user={hiveUser}
            isDaoContract={isDaoContract}
            onCreateDao={handleCreateDao}
            onCreateProposal={handleCreateProposal}
            setBackOverride={setBackOverride}
            deepLink={deepLink}
            clearDeepLink={clearDeepLink}
          />
        }
      />
      <ActionBar>
        <Button onClick={() => (backOverride ? backOverride() : setStep(0))}>&lt; Back</Button>
        {!hidesNext && (
          <Button
            variant="primary"
            disabled={!selectedContract || (!isMobile && !selectedFunction)}
            onClick={handleNext}
          >
            Next &gt;
          </Button>
        )}
      </ActionBar>
    </TerminalWindow>
  )
}
