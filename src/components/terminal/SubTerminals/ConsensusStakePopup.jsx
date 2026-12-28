import { useState } from 'preact/hooks'
import useBroadcast from '../../../lib/useBroadcast.js'
import Button from '../../ui/Button.jsx'
import FormField from '../../ui/FormField.jsx'
import Notice from '../../ui/Notice.jsx'
import { ModeSwitch } from '../../ui/Switch.jsx'
import { AmountField, useAmount } from './WalletAmount.jsx'

const formatBalance = (raw) => (Number(raw || 0) / 1000).toFixed(3)

export default function ConsensusStakePopup({ onClose, aioha, user, balances, refresh }) {
  const [isUnstake, setIsUnstake] = useState(false)
  const field = useAmount()
  const { broadcast, busy, error, needsApproval } = useBroadcast(aioha)

  const account = (user || '').replace(/^hive:/, '')
  const available = formatBalance(isUnstake ? balances?.hive_consensus : balances?.hive)
  const canSubmit = field.amount && field.value <= parseFloat(available) && !busy

  const submit = () => {
    const payload = {
      net_id: 'vsc-testnet',
      from: `hive:${account}`,
      to: `hive:${account}`,
      amount: field.amount,
      asset: 'hive',
      memo: '',
    }
    const op = [
      'custom_json',
      {
        required_auths: [account],
        required_posting_auths: [],
        id: isUnstake ? 'vsc.consensus_unstake' : 'vsc.consensus_stake',
        json: JSON.stringify(payload),
      },
    ]
    broadcast([op], () => {
      refresh({ force: true, withLoading: true })
      onClose()
    })
  }

  return (
    <div className="form">
      <FormField label="Action" hintText="Stake HIVE for consensus (node operators). Unstaking takes about 5 election epochs (~1 day).">
        <ModeSwitch off="Stake" on="Unstake" checked={isUnstake} onChange={setIsUnstake} />
      </FormField>
      <div className="dim">Available: {available} {isUnstake ? 'cHIVE' : 'HIVE'}</div>
      <div className="flex gap-2">
        <AmountField field={field} className="grow" />
        <Button onClick={() => field.setText(available)}>Max</Button>
      </div>
      {error && <Notice>{error}</Notice>}
      {needsApproval && <Notice tone="warn">Please accept the transaction in HiveAuth.</Notice>}
      <Button variant="primary" block onClick={submit} disabled={!canSubmit}>
        {busy ? 'Processing...' : isUnstake ? 'Unstake cHIVE' : 'Stake HIVE'}
      </Button>
    </div>
  )
}
