import { useState } from 'preact/hooks'
import { depositOps, planTopUp, toMilli } from '../../../lib/funds.js'
import useBroadcast from '../../../lib/useBroadcast.js'
import TopUpNote from '../../common/TopUpNote.jsx'
import Button from '../../ui/Button.jsx'
import FormField from '../../ui/FormField.jsx'
import Notice from '../../ui/Notice.jsx'
import { ModeSwitch } from '../../ui/Switch.jsx'
import { useAccountBalances } from '../providers/AccountBalanceProvider.jsx'
import { useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import { AmountField, useAmount } from './WalletAmount.jsx'

export default function ConsensusStakePopup({ onClose, aioha, user }) {
  const [isUnstake, setIsUnstake] = useState(false)
  const field = useAmount()
  const { networkConfig } = useNetworkType()
  const { balances, spendable, refresh } = useAccountBalances()
  const { broadcast, busy, error, needsApproval } = useBroadcast(aioha)

  const account = (user || '').replace(/^hive:/, '')
  const { HIVE } = networkConfig.assetSymbols
  const available = isUnstake ? Number(balances?.hive_consensus ?? 0) / 1000 : spendable.hive
  const canSubmit = field.amount && field.value <= available && !busy

  /** A stake may be more than what is on Magi: the rest is deposited first. */
  const planDeposits = async () => {
    const funds = await refresh({ force: true })
    if (!funds) throw new Error('Could not read your balance. Please try again.')
    const { deposit, missing } = planTopUp({ hive: toMilli(field.amount) }, funds)
    if (missing.length) throw new Error(`Not enough ${HIVE} on Magi and Hive together`)
    return depositOps(account, deposit, networkConfig.hiveSymbols)
  }

  const buildOps = async () => [
    ...(isUnstake ? [] : await planDeposits()),
    [
      'custom_json',
      {
        required_auths: [account],
        required_posting_auths: [],
        id: isUnstake ? 'vsc.consensus_unstake' : 'vsc.consensus_stake',
        json: JSON.stringify({
          net_id: networkConfig.vscNetworkId,
          from: `hive:${account}`,
          to: `hive:${account}`,
          amount: field.amount,
          asset: 'hive',
          memo: '',
        }),
      },
    ],
  ]

  const submit = () =>
    broadcast(buildOps, () => {
      refresh({ force: true, withLoading: true })
      onClose()
    })

  return (
    <div className="form">
      <FormField label="Action" hintText="Stake HIVE for consensus (node operators). Unstaking takes about 5 election epochs (~1 day).">
        <ModeSwitch off="Stake" on="Unstake" checked={isUnstake} onChange={setIsUnstake} />
      </FormField>
      <div className="dim">Available: {available.toFixed(3)} {isUnstake ? 'cHIVE' : `${HIVE} (Magi and Hive)`}</div>
      <div className="flex gap-2">
        <AmountField field={field} className="grow" />
        <Button onClick={() => field.setText(available.toFixed(3))}>Max</Button>
      </div>
      {!isUnstake && canSubmit && <TopUpNote amount={field.amount} asset="hive" />}
      {error && <Notice>{error}</Notice>}
      {needsApproval && <Notice tone="warn">Please accept the transaction in HiveAuth.</Notice>}
      <Button variant="primary" block onClick={submit} disabled={!canSubmit}>
        {busy ? 'Processing...' : isUnstake ? 'Unstake cHIVE' : 'Stake HIVE'}
      </Button>
    </div>
  )
}
