import { assetKey } from '../../lib/dao/model.js'
import { getAssetSymbolsFromCookie } from '../terminal/providers/NetworkTypeProvider.jsx'

const symbolOf = (asset) => {
  const symbols = getAssetSymbolsFromCookie()
  return { hive: symbols.HIVE, hbd: symbols.HBD, hbd_savings: symbols.sHBD }[assetKey(asset)] ?? String(asset).toUpperCase()
}

export const formatCoins = (amount, asset) => `${Number(amount).toFixed(3)} ${symbolOf(asset)}`

/** "0.900 HBD, 2.000 HIVE", or null when there is nothing. */
export const formatTreasury = (treasury) =>
  Object.entries(treasury).filter(([, amount]) => amount > 0).map(([asset, amount]) => formatCoins(amount, asset)).join(', ') || null

export const formatHours = (hours) => (hours >= 48 && hours % 24 === 0 ? `${hours / 24} days` : `${hours}h`)
export const formatDate = (time) => (time ? new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '-')
export const handle = (account) => `@${String(account ?? '').replace(/^hive:/, '')}`
