import { useAssetSymbols, useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import TransferForm from './TransferForm.jsx'

export default function WithdrawPopup({ onClose, aioha, user }) {
  const { HBD } = useAssetSymbols()
  const { networkConfig } = useNetworkType()
  const account = (user || 'unknown').replace(/^hive:/, '')

  const buildOps = ({ amount, asset, receiver }) => [
    [
      'custom_json',
      {
        required_auths: [account],
        required_posting_auths: [],
        id: 'vsc.withdraw',
        json: JSON.stringify({
          from: `hive:${account}`,
          to: `hive:${receiver}`,
          // The chain only knows hive/hbd, whatever the testnet calls them.
          asset: asset === HBD ? 'hbd' : 'hive',
          net_id: networkConfig.vscNetworkId,
          amount,
        }),
      },
    ],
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
