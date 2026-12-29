import { useEffect, useMemo, useState } from 'preact/hooks'
import contractsCfg, { DAO_CONTRACT } from '../../data/contracts'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import Button from '../ui/Button.jsx'
import ContractGrid from './ContractGrid.jsx'
import ContractDetails from './ContractDetails.jsx'
import ActionBar from '../ui/ActionBar.jsx'
import SplitView from '../ui/SplitView.jsx'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { useAioha } from '@aioha/react-ui'

const STORAGE_KEY = 'stepSelectActivePage'
const LOTTERY_VSC_ID = 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7'
const TOKEN_VSC_ID = 'vsc1PLACEHOLDER_TOKENS'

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
    return (contractsCfg.contracts || []).filter(contract => {
      // Show all contracts in dev mode, but filter out devOnly contracts in production
      if (contract.devOnly && !isDev) {
        return false
      }
      return true
    })
  }, [])
  const { user } = useAioha()
  const isMobile = useDeviceBreakpoint()
  const [activePage, setActivePage] = useState(() => (deepLink ? 'details' : getStoredPage()))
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
  const isDaoContract = Boolean(DAO_CONTRACT) && selectedContract === DAO_CONTRACT
  const isLotteryContract = selectedContract?.vscId === LOTTERY_VSC_ID
  const isTokenContract = selectedContract?.vscId === TOKEN_VSC_ID

  const openDaoForm = (nextFnName, nextParams = {}) => {
    setContractId(DAO_CONTRACT.vscId)
    setFnName(nextFnName)
    setParams(nextParams)
    setStep(2)
  }
  const handleCreateDao = () => openDaoForm('project_create')
  const handleCreateProposal = (dao) =>
    openDaoForm('proposal_create', { projectId: dao.id, duration: String(dao.proposalDuration) })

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
  const hidesNext = (isDaoContract || isTokenContract) && !selectedFunction && (!isMobile || activePage === 'details')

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
