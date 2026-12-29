import { useEffect } from 'preact/hooks'
import { findParam, isBlank, readParam, toNumber } from '../../../lib/call/fields.js'
import { assetShares } from '../../../lib/call/formats.js'
import { formatCoins } from '../../Dao/format.js'
import AssetAmountInput from '../../common/AssetAmountInput.jsx'
import { useAccountBalances } from '../../terminal/providers/AccountBalanceProvider.jsx'
import Notice from '../../ui/Notice.jsx'

const NO_PAYMENT = { amount: '', asset: 'HIVE' }

/** What the prizes ask for, per asset: { hive: { fixed: 2, percent: 100 } } */
function prizesPerAsset(fn, params) {
  const totals = {}
  const add = (asset, kind, amount) => {
    const total = (totals[asset.toLowerCase()] ??= { fixed: 0, percent: 0 })
    total[kind] += toNumber(amount) || 0
  }
  for (const group of assetShares.parse(readParam(params, findParam(fn, 'assetShares')))) {
    group.amounts.forEach((amount) => add(group.asset, 'percent', amount))
  }
  const winners = readParam(params, findParam(fn, 'winners'))
  for (const winner of Array.isArray(winners) ? winners : []) {
    winner.prizes?.forEach(({ asset, amount, isFixed }) => asset && add(asset, isFixed ? 'fixed' : 'percent', amount))
  }
  return totals
}

/** How much the call pays, and in what. */
export default function PaymentField({ p, label, params, fn, value, onChange, ticket }) {
  const { spendable } = useAccountBalances()
  const isLottery = fn.name === 'join_lottery'

  // Tickets are only sold for HIVE.
  useEffect(() => {
    if (isLottery && value && value.asset !== 'HIVE') onChange({ ...value, asset: 'HIVE' })
  }, [isLottery, value])

  if (p.readOnly) return <FixedPrice label={label} value={value} />

  const prizes = prizesPerAsset(fn, params)
  if (Object.keys(prizes).length > 1) {
    return <SplitPayment label={label} prizes={prizes} value={value} onChange={onChange} spendable={spendable} rcLimit={params.rcLimit} />
  }

  const payment = value ?? NO_PAYMENT
  const tickets = ticket ? Math.floor(toNumber(payment.amount) / ticket.price) || 0 : 0
  return (
    <div className="col gap-1">
      <AssetAmountInput
        label={label}
        amount={payment.amount}
        onAmountChange={(amount) => onChange({ ...payment, amount })}
        asset={payment.asset}
        onAssetChange={(asset) => onChange({ ...payment, asset })}
        balances={spendable}
        hideAssetDropdown={isLottery}
        rcLimit={params.rcLimit}
      />
      {isLottery && ticket && (
        <p className="m-0">
          <b>{tickets} {tickets === 1 ? 'ticket' : 'tickets'}</b> at {ticket.price.toFixed(3)} HIVE each.{' '}
          <span className="dim">More tickets raise your chance, but you can win only one prize.</span>
        </p>
      )}
    </div>
  )
}

function FixedPrice({ label, value }) {
  const amount = toNumber(value?.amount)
  return (
    <div className="field field--switch">
      <span className="field__label">{label}</span>
      {isBlank(value?.amount)
        ? <span className="dim">Select a DAO to see the cost</span>
        : amount === 0 ? 'Free' : formatCoins(amount, value.asset)}
    </div>
  )
}

function SplitPayment({ label, prizes, value, onChange, spendable, rcLimit }) {
  return (
    <div className="col gap-3">
      <span>{label}</span>
      {Object.entries(prizes).map(([asset, { fixed, percent }]) => {
        const amount = value?.[asset] ?? ''
        return (
          <div key={asset} className="col gap-1">
            <AssetAmountInput
              label={asset.toUpperCase()}
              amount={amount}
              onAmountChange={(next) => onChange({ ...value, [asset]: next })}
              asset={asset === 'hive' ? 'HIVE' : 'HBD'}
              balances={spendable}
              hideAssetDropdown
              rcLimit={rcLimit}
            />
            {toNumber(amount) < fixed && <Notice tone="warn">The fixed prizes add up to {fixed.toFixed(3)} {asset.toUpperCase()}.</Notice>}
            {percent > 0 && Math.abs(percent - 100) > 0.1 && (
              <Notice tone="warn">The {asset.toUpperCase()} shares add up to {percent.toFixed(1)}% instead of 100%.</Notice>
            )}
          </div>
        )
      })}
    </div>
  )
}
