import { useAssetSymbols, useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import TransferForm from './TransferForm.jsx'

const GATEWAY = 'vsc.gateway'

export default function DepositPopup({ onClose, aioha, user }) {
  const account = (user || 'unknown').replace(/^hive:/, '')

  const { HBD } = useAssetSymbols()
  const { hiveSymbols } = useNetworkType().networkConfig

  const buildOps = ({ amount, asset, receiver }) => [
    [
      'transfer',
      {
        from: account,
        to: GATEWAY,
        amount: `${amount} ${asset === HBD ? hiveSymbols.HBD : hiveSymbols.HIVE}`,
        memo: `to=${receiver}`,
      },
    ],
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
