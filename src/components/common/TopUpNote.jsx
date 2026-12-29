import { DEFAULT_RC_LIMIT, formatMilli, planTopUp, toMilli } from '../../lib/funds.js'
import { useAccountBalances } from '../terminal/providers/AccountBalanceProvider.jsx'
import { useAssetSymbols } from '../terminal/providers/NetworkTypeProvider.jsx'
import Notice from '../ui/Notice.jsx'

/** Tells the user when paying `amount` will also deposit from their Hive wallet. */
export default function TopUpNote({ amount, asset, rcLimit }) {
  const symbols = useAssetSymbols()
  const { funds } = useAccountBalances()
  const key = String(asset).toLowerCase()
  if (!funds || (key !== 'hive' && key !== 'hbd')) return null

  const { deposit, rcExtra } = planTopUp({ [key]: toMilli(amount) }, funds, Number(rcLimit) || DEFAULT_RC_LIMIT)
  if (!deposit[key]) return null

  const symbol = key === 'hive' ? symbols.HIVE : symbols.HBD
  return (
    <Notice tone="dim">
      Not enough on Magi: {formatMilli(deposit[key])} {symbol} will be deposited from your Hive wallet in the same
      transaction.
      {key === 'hbd' && rcExtra > 0 && ` ${formatMilli(rcExtra)} of it is only needed as RC and stays yours.`}
    </Notice>
  )
}
