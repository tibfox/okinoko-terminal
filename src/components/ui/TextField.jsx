import { useId } from 'preact/hooks'
import { playBeep } from '../../lib/beep.js'

const NUMBER_KEYS = new Set(['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'])

const isNumberKey = (event, value) =>
  NUMBER_KEYS.has(event.key) ||
  event.ctrlKey ||
  event.metaKey ||
  /^\d$/.test(event.key) ||
  (event.key === '.' && !String(value).includes('.'))

/** Text input with its label set into the top border. */
export default function TextField({
  label,
  hideLabel = false,
  type = 'text',
  value,
  prefix,
  invalid = false,
  multiline = false,
  className = '',
  style,
  beep = true,
  ...props
}) {
  const id = useId()
  const Input = multiline ? 'textarea' : 'input'

  const handleKeyDown = (event) => {
    if (type === 'number' && !isNumberKey(event, value)) {
      event.preventDefault()
      return
    }
    if (beep) playBeep(700 + Math.random() * 400, 7, 'sine')
  }

  return (
    <div className={`field ${invalid ? 'field--invalid' : ''} ${className}`} style={style}>
      {label && (
        <label className={hideLabel ? 'visually-hidden' : 'field__label'} htmlFor={id}>
          {label}
        </label>
      )}
      {prefix && <span className="field__prefix">{prefix}</span>}
      <Input
        id={id}
        type={multiline ? undefined : type}
        value={value}
        onKeyDown={handleKeyDown}
        className="field__input"
        {...props}
      />
    </div>
  )
}
