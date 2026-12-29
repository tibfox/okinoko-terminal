import { useMemo } from 'preact/hooks'
import TextField from '../ui/TextField.jsx'
import Dropdown from '../ui/Dropdown.jsx'
import TopUpNote from './TopUpNote.jsx'
import { useAssetSymbols } from '../terminal/providers/NetworkTypeProvider.jsx'

/**
 * Asset amount input component with asset dropdown and balance display
 *
 * @param {string} label - Label for the input field
 * @param {string} amount - Current amount value
 * @param {function} onAmountChange - Callback when amount changes
 * @param {string} asset - Current asset ('HIVE' or 'HBD')
 * @param {function} onAssetChange - Callback when asset changes
 * @param {object} balances - What the user can spend: { hive, hbd, hbd_savings }
 * @param {number} rcLimit - RC limit of the call the amount is paid with
 * @param {boolean} hideAssetDropdown - If true, hides the asset dropdown
 * @param {object} style - Additional styles for the container
 */
export default function AssetAmountInput({
  label = 'Amount',
  amount,
  onAmountChange,
  asset = 'HIVE',
  onAssetChange,
  balances = {},
  hideAssetDropdown = false,
  rcLimit,
  style = {},
}) {
  const assetSymbols = useAssetSymbols()

  const currentBalance = useMemo(() => {
    if (asset === 'HIVE') return balances.hive || 0
    if (asset === 'hbd_savings' || asset === 'tbd_savings') return balances.hbd_savings || 0
    return balances.hbd || 0
  }, [asset, balances])

  // Display label for asset (hbd_savings -> "sHBD" or "sTBD" for balance display)
  const assetDisplayLabel = useMemo(() => {
    if (asset === 'hbd_savings' || asset === 'tbd_savings') return assetSymbols.sHBD
    if (asset === 'HBD' || asset === 'TBD') return assetSymbols.HBD
    if (asset === 'HIVE') return assetSymbols.HIVE
    return asset
  }, [asset, assetSymbols])

  const exceedsBalance = useMemo(() => {
    if (!amount) return false
    const num = parseFloat(amount)
    return !isNaN(num) && num > currentBalance
  }, [amount, currentBalance])

  const handleAmountChange = (e) => {
    let val = e.target.value
    // Convert commas to dots for decimal separator
    val = val.replace(/,/g, '.')
    // Allow only digits and dots
    val = val.replace(/[^0-9.]/g, '')
    // Only allow one decimal point
    const parts = val.split('.')
    if (parts.length > 2) {
      val = parts[0] + '.' + parts.slice(1).join('')
    }
    onAmountChange(val)
  }

  const handleAmountBlur = (e) => {
    const val = parseFloat(String(e.target.value).replace(',', '.'))
    if (!isNaN(val) && val > 0) {
      onAmountChange(val.toFixed(3))
    }
  }

  return (
    <div className="flex wrap items-center gap-2" style={style}>
      <TextField
        label={label}
        inputMode="decimal"
        placeholder="0.000"
        value={amount}
        invalid={exceedsBalance}
        onChange={handleAmountChange}
        onBlur={handleAmountBlur}
        className="grow"
      />
      {!hideAssetDropdown && (
        <Dropdown
          compact
          options={[
            { value: 'HIVE', label: assetSymbols.HIVE },
            { value: 'HBD', label: assetSymbols.HBD },
            { value: 'hbd_savings', label: assetSymbols.stakedHBD },
          ]}
          value={asset}
          onChange={(val) => onAssetChange?.(val)}
        />
      )}
      <span className={`mt-2 nowrap ${exceedsBalance ? 'err' : 'dim'}`}>
        of {currentBalance.toFixed(3)} {assetDisplayLabel}
      </span>
      {!exceedsBalance && <TopUpNote amount={amount} asset={asset} rcLimit={rcLimit} />}
    </div>
  )
}
