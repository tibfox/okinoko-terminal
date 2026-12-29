import { useAioha } from '@aioha/react-ui'
import { useLogin } from '../../common/LoginProvider.jsx'
import Avatar from '../../ui/Avatar.jsx'
import Button from '../../ui/Button.jsx'
import InfoIcon from '../../ui/InfoIcon.jsx'
import Meter from '../../ui/Meter.jsx'
import { useAccountBalances } from '../providers/AccountBalanceProvider.jsx'
import { useAssetSymbols } from '../providers/NetworkTypeProvider.jsx'
import { useAccountActions } from '../useAccountActions.jsx'

const formatAmount = (raw) => {
  const amount = Number(raw) / 1000
  return Number.isFinite(amount) && amount !== 0 ? amount.toFixed(3) : '-'
}

const balanceRows = ({ HIVE, HBD, sHBD }) => [
  { key: 'hive', label: HIVE, hint: `The amount of unstaked ${HIVE} in your wallet.` },
  { key: 'hbd', label: HBD, hint: `The amount of unstaked ${HBD} in your account. It decides how much RC you have available.` },
  { key: 'hbd_savings', label: sHBD, hint: `Staked ${HBD} give you 15% APR while still being transferrable.` },
  { key: 'hive_consensus', label: 'cHIVE', hint: 'Staked HIVE, only needed for node operators.' },
  {
    key: 'consensus_unstaking',
    label: 'cHIVE unst.',
    hint: 'HIVE that is being unstaked. It becomes available after five elections (about a day).',
  },
  {
    key: 'pending_hbd_unstaking',
    label: `${sHBD} unst.`,
    hint: `${HBD} that is being unstaked. It becomes available after about three days.`,
  },
]

export default function AccountDataPanel() {
  const { user } = useAioha()
  const { openLogin } = useLogin()
  const { balances, l1, rc, loading, refresh } = useAccountBalances()
  const { openDeposit, openWithdraw, openStake, openDeploy } = useAccountActions()
  const assetSymbols = useAssetSymbols()

  if (!user) {
    return (
      <div className="col gap-3">
        <p>Sign in to view account data.</p>
        <Button variant="primary" onClick={openLogin}>Connect wallet</Button>
      </div>
    )
  }

  const name = user.replace(/^hive:/, '')
  const rcPercent = rc?.max_rcs ? Math.min(100, (rc.amount / rc.max_rcs) * 100) : 0

  return (
    <div className="col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" className="account__who" onClick={openLogin} title="Change wallet">
          <Avatar key={name} username={name} size={44} />
          <span className="truncate">@{name}</span>
        </button>
        <Button
          small
          variant="quiet"
          title="Refresh balances"
          disabled={loading}
          onClick={() => refresh({ force: true, withLoading: true })}
        >
          {loading ? '...' : 'Reload'}
        </Button>
      </div>

      <div className="account__actions">
        <Button small onClick={openDeposit}>Deposit</Button>
        <Button small onClick={openWithdraw}>Withdraw</Button>
        <Button small onClick={openStake} title="Consensus stake">Stake</Button>
        <Button small onClick={() => openDeploy({ hideSourceTabs: true })} title="Deploy contract">Deploy</Button>
      </div>

      <div>
        <div className="flex between">
          <span className="flex-inline gap-1">
            RC
            <InfoIcon tooltip={`Resource Credits on the Magi network. They refill automatically, based on your unstaked ${assetSymbols.HBD}.`} />
          </span>
          <span className="bright">{rc ? `${rcPercent.toFixed(1)}%` : loading ? '...' : '-'}</span>
        </div>
        <Meter percent={rcPercent} label="Resource credits" />
        {rc && (
          <div className="dim small right">
            {Math.floor(rc.amount / 1000)} / {Math.floor(rc.max_rcs / 1000)}
          </div>
        )}
      </div>

      <table className="kv">
        <tbody>
          {balanceRows(assetSymbols).map(({ key, label, hint }) => (
            <tr key={key}>
              <th scope="row">{label} <InfoIcon tooltip={hint} /></th>
              <td>{balances ? formatAmount(balances[key]) : loading ? '...' : '-'}</td>
            </tr>
          ))}
          {[['hive', assetSymbols.HIVE], ['hbd', assetSymbols.HBD]].map(([key, symbol]) => (
            <tr key={`l1-${key}`}>
              <th scope="row">
                {symbol} on Hive{' '}
                <InfoIcon tooltip="What is in your Hive wallet. It is deposited automatically when an action needs more than you have on Magi." />
              </th>
              <td>{l1 ? formatAmount(l1[key] * 1000) : loading ? '...' : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
