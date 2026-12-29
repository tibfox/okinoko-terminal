import TransferForm from './TransferForm.jsx'

const GATEWAY = 'vsc.gateway'

export default function DepositPopup({ onClose, aioha, user }) {
  const account = (user || 'unknown').replace(/^hive:/, '')

  const buildOps = ({ amount, asset, receiver }) => [
    ['transfer', { from: account, to: GATEWAY, amount: `${amount} ${asset}`, memo: `to=${receiver}` }],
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
