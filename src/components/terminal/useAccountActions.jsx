import { useContext } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { PopupContext } from '../../popup/context.js'
import { useAccountBalances } from './providers/AccountBalanceProvider.jsx'
import ConsensusStakePopup from './SubTerminals/ConsensusStakePopup.jsx'
import ContractDeployPopup from './SubTerminals/ContractDeployPopup.jsx'
import DepositPopup from './SubTerminals/DepositPopup.jsx'
import WithdrawPopup from './SubTerminals/WithdrawPopup.jsx'

const WALLET_WIDTH = '34vw'

/** Everything that moves money or deploys, openable from the account window and the status line. */
export function useAccountActions() {
  const { openPopup, closePopup } = useContext(PopupContext)
  const { user, aioha } = useAioha()
  const { balances, refresh } = useAccountBalances()

  const openDeposit = () =>
    openPopup({
      title: 'Deposit',
      body: () => <DepositPopup onClose={closePopup} aioha={aioha} user={user} />,
      width: WALLET_WIDTH,
    })

  const openWithdraw = () =>
    openPopup({
      title: 'Withdraw',
      body: () => <WithdrawPopup onClose={closePopup} aioha={aioha} user={user} />,
      width: WALLET_WIDTH,
    })

  const openStake = () =>
    openPopup({
      title: 'Consensus Stake',
      body: () => (
        <ConsensusStakePopup onClose={closePopup} aioha={aioha} user={user} balances={balances} refresh={refresh} />
      ),
      width: WALLET_WIDTH,
    })

  const openDeploy = (deployProps) => {
    let isProcessing = false
    openPopup({
      title: 'Deploy Contract',
      body: () => (
        <ContractDeployPopup
          onClose={closePopup}
          aioha={aioha}
          user={user}
          onProcessingChange={(processing) => { isProcessing = processing }}
          {...deployProps}
        />
      ),
      width: '42vw',
      confirmClose: () => isProcessing && 'Deployment is in progress. Are you sure you want to close?',
    })
  }

  return { openDeposit, openWithdraw, openStake, openDeploy }
}
