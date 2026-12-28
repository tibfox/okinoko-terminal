import { useState } from 'preact/hooks'
import TextField from '../../ui/TextField.jsx'

const DECIMAL = /^\d*([.]\d{0,3})?$/

/** Amount text with 3 decimals. `amount` is ready to sign, or null while invalid. */
export function useAmount() {
  const [text, setText] = useState('')
  const value = parseFloat(text)
  const isValid = Number.isFinite(value) && value > 0
  return { text, setText, value, amount: isValid ? value.toFixed(3) : null }
}

export function AmountField({ field, ...props }) {
  const handleChange = (event) => {
    const next = event.target.value.replace(',', '.')
    if (DECIMAL.test(next)) field.setText(next)
  }
  return (
    <TextField
      label="Amount"
      inputMode="decimal"
      placeholder="0.000"
      value={field.text}
      onChange={handleChange}
      onBlur={() => field.amount && field.setText(field.amount)}
      {...props}
    />
  )
}
