import { depositOp } from '../../../lib/walletOps.js'
import { useAssetSymbols, useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import TransferForm from './TransferForm.jsx'

export default function DepositPopup({ onClose, aioha, user }) {
  const account = (user || 'unknown').replace(/^hive:/, '')

  const { HBD } = useAssetSymbols()
  const { networkConfig } = useNetworkType()

  const buildOps = ({ amount, asset, receiver }) => [
    depositOp(account, networkConfig, { amount, asset: asset === HBD ? 'hbd' : 'hive', receiver }),
  ]

  return (
    <TransferForm
      aioha={aioha}
      account={account}
      kind="Deposit"
      intro={`Deposit from Hive L1 wallet @${account} to Magi.`}
      buildOps={buildOps}
      onClose={onClose}
    />
  )
}
