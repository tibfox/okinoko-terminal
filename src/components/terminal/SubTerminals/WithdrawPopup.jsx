import { withdrawOp } from '../../../lib/walletOps.js'
import { useAssetSymbols, useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import TransferForm from './TransferForm.jsx'

export default function WithdrawPopup({ onClose, aioha, user }) {
  const { HBD } = useAssetSymbols()
  const { networkConfig } = useNetworkType()
  const account = (user || 'unknown').replace(/^hive:/, '')

  const buildOps = ({ amount, asset, receiver }) => [
    withdrawOp(account, networkConfig, { amount, asset: asset === HBD ? 'hbd' : 'hive', receiver }),
  ]

  return (
    <TransferForm
      aioha={aioha}
      account={account}
      kind="Withdrawal"
      intro={`Withdraw from Magi wallet @${account} to Hive L1.`}
      buildOps={buildOps}
      onClose={onClose}
    />
  )
}
