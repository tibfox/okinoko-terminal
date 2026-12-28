import DescriptionBox from '../ui/DescriptionBox.jsx'
import FunctionGrid from './FunctionGrid.jsx'
import DaoUserLists from './DaoUserLists.jsx'
import LotteryUserLists from './LotteryUserLists.jsx'
import GorakuTokenPanel from './GorakuTokenPanel.jsx'
import TokenPanel from './TokenPanel.jsx'
import NftPanel from './NftPanel.jsx'
import InfoIcon from '../ui/InfoIcon.jsx'
import { getNetworkConfigFromCookie } from '../terminal/providers/NetworkTypeProvider.jsx'

const LOTTERY_VSC_ID = 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7'
const GORAKU_VSC_ID = 'vsc1PLACEHOLDER_GAMES2'
const TOKEN_VSC_ID = 'vsc1PLACEHOLDER_TOKENS'
const NFT_VSC_ID = 'vsc1PLACEHOLDER_NFTS'

const EXPLORER_URL = getNetworkConfigFromCookie().explorerUrl

const Explorer = ({ path, children }) => (
  <a href={`${EXPLORER_URL}/${path}`} target="_blank" rel="noopener noreferrer">{children}</a>
)

export default function ContractDetails({
  isMobile,
  selectedContract,
  selectedFunction,
  fnName,
  user,
  isDaoContract,
  onCreateDao,
  onCreateProposal,
  setParams,
  setFnName,
  setStep,
  setContractId,
  setBackOverride,
  deepLink,
  clearDeepLink,
}) {
  if (!selectedContract) {
    return <p className="dim">Select a contract to view details.</p>
  }

  const isLotteryContract = selectedContract?.vscId === LOTTERY_VSC_ID
  const isGorakuContract = selectedContract?.vscId === GORAKU_VSC_ID
  const isTokenContract = selectedContract?.vscId === TOKEN_VSC_ID
  const isNftContract = selectedContract?.vscId === NFT_VSC_ID

  // Build contract details tooltip as a table
  const contractDetailsTooltip = (
    <table className="kv">
      <tbody>
        {[
          ['Owner', <Explorer path={`address/hive:${selectedContract.owner}`}>{selectedContract.owner}</Explorer>],
          ['Deployed', selectedContract.deployedOn],
          ['Verified', selectedContract.verifiedOn],
          ['Contract', <Explorer path={`contract/${selectedContract.vscId}`}>{selectedContract.vscId}</Explorer>],
        ].map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
        {selectedContract.description && (
          <tr>
            <td colSpan={2} className="left">{selectedContract.description}</td>
          </tr>
        )}
      </tbody>
    </table>
  )

  return (
    <div className="col scroll gap-3 h-full">
      <h2 className="heading">
        <span className="grow">{selectedContract.name || 'Contract'}</span>
        <InfoIcon tooltip={contractDetailsTooltip} />
      </h2>

      {/* --- Functions/Games Section --- */}
      {!isDaoContract && !isLotteryContract && !isTokenContract && !isNftContract && (
        <>
          {/* Goraku Token Panel (inside Games section, above game tiles) */}
          {isGorakuContract && (
            <GorakuTokenPanel />
          )}
          {/* To revert to list on mobile, change FunctionGrid back to FunctionList */}
          <FunctionGrid
            selectedContract={selectedContract}
            fnName={fnName}
            setFnName={setFnName}
          />
          <DescriptionBox
            text={selectedFunction?.description}
            isMobile={isMobile}
          />
        </>
      )}

      {isDaoContract && (
        <DaoUserLists
          user={user}
          isMobile={isMobile}
          onCreateDao={onCreateDao}
          onCreateProposal={onCreateProposal}
          setParams={setParams}
          setFnName={setFnName}
          setStep={setStep}
          setContractId={setContractId}
          setBackOverride={setBackOverride}
          deepLink={deepLink}
          clearDeepLink={clearDeepLink}
        />
      )}

      {isTokenContract && (
        <TokenPanel user={user} isMobile={isMobile} />
      )}

      {isNftContract && (
        <NftPanel user={user} isMobile={isMobile} />
      )}

      {isLotteryContract && (
        <LotteryUserLists
          user={user}
          isMobile={isMobile}
          onCreateLottery={() => {
            setContractId?.(LOTTERY_VSC_ID)
            setFnName?.('create_lottery')
            setStep?.(2)
          }}
          setParams={setParams}
          setFnName={setFnName}
          setStep={setStep}
          setContractId={setContractId}
          deepLink={deepLink}
          clearDeepLink={clearDeepLink}
        />
      )}
    </div>
  )
}
