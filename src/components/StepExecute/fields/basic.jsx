/** Fields for a single value: text, numbers, accounts, links, yes/no. */
import { isTrue, toAddress, toNumber } from '../../../lib/call/fields.js'
import Switch from '../../ui/Switch.jsx'
import TextField from '../../ui/TextField.jsx'

const clamp = (value, { min = -Infinity, max = Infinity }) => Math.min(max, Math.max(min, value))

export function TextParam({ label, value, onChange, ...props }) {
  return <TextField label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
}

/** decimals: how many the value may have; leaving the field brings it into the limits. */
export function NumberParam({ p, label, value, onChange, decimals = 3, fixed = false, suffix }) {
  const pattern = new RegExp(`^-?\\d*${decimals ? `([.]\\d{0,${decimals}})?` : ''}$`)

  const handleChange = (event) => {
    const next = event.target.value.replace(',', '.')
    if (pattern.test(next)) onChange(next)
    else event.target.value = value ?? ''
  }

  const handleBlur = () => {
    const number = toNumber(value)
    if (!Number.isFinite(number)) return
    const limited = clamp(number, p)
    onChange(fixed ? limited.toFixed(decimals) : String(limited))
  }

  const input = (
    <TextField
      label={label}
      inputMode={decimals ? 'decimal' : 'numeric'}
      placeholder={fixed ? (0).toFixed(decimals) : undefined}
      value={value ?? ''}
      onInput={handleChange}
      onBlur={handleBlur}
      className="grow"
    />
  )
  return suffix ? <div className="flex items-center gap-2">{input}<span>{suffix}</span></div> : input
}

export function AddressParam({ label, value, onChange }) {
  return (
    <TextField
      label={label}
      placeholder="hive:username"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value.trim())}
      onBlur={() => onChange(toAddress(value))}
    />
  )
}

const isUrl = (value) => {
  try {
    return Boolean(new URL(value).host)
  } catch {
    return false
  }
}

export function UrlParam({ label, value, onChange }) {
  return (
    <TextParam
      label={label}
      value={value}
      onChange={onChange}
      placeholder="https://example.com"
      invalid={Boolean(value) && !isUrl(value)}
    />
  )
}

export function BoolParam({ p, label, value, onChange }) {
  return (
    <div className="field field--switch">
      <span className="field__label">{label}</span>
      <div className="flex items-center gap-3">
        <span className={isTrue(value) ? 'dim' : undefined}>{p.displayFalse ?? 'No'}</span>
        <Switch checked={isTrue(value)} onChange={onChange} label={label} />
        <span className={isTrue(value) ? undefined : 'dim'}>{p.displayTrue ?? 'Yes'}</span>
      </div>
    </div>
  )
}
