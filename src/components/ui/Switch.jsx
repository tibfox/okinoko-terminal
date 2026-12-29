import { playBeep } from '../../lib/beep.js'

export default function Switch({ name = '', checked, onChange, beep = true, label }) {
  const toggle = () => {
    onChange(!checked)
    if (beep) playBeep(700, 25, 'square')
  }

  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={Boolean(checked)}
      aria-label={name ? undefined : label || 'Toggle'}
      onClick={toggle}
    >
      {name && <span className="switch__name">{name}</span>}
      <span className="switch__track" aria-hidden="true">
        <span className="switch__thumb" />
      </span>
    </button>
  )
}

/** A switch between two named modes: "General [ ] Custom JSON". */
export function ModeSwitch({ label, off, on, checked, onChange }) {
  return (
    <div className="mode-switch">
      {label && <span className="dim">{label}</span>}
      <span className={checked ? 'dim' : 'accent'}>{off}</span>
      <Switch checked={checked} onChange={onChange} label={`${off} or ${on}`} />
      <span className={checked ? 'accent' : 'dim'}>{on}</span>
    </div>
  )
}
