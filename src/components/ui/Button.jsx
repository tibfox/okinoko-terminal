import { playBeep } from '../../lib/beep.js'

/**
 * The one button.
 *
 * variant: 'default' outlined, 'primary' filled (the main action of a view),
 * 'quiet' no border, 'danger' destructive.
 */
export default function Button({
  children,
  variant = 'default',
  active = false,
  small = false,
  block = false,
  beep = true,
  className = '',
  type = 'button',
  onClick,
  ...props
}) {
  const handleClick = (event) => {
    if (beep) playBeep(400, 25, 'square')
    onClick?.(event)
  }

  const classes = [
    'btn',
    `btn--${variant}`,
    active && 'btn--active',
    small && 'btn--small',
    block && 'btn--block',
    className,
  ]

  return (
    <button type={type} className={classes.filter(Boolean).join(' ')} onClick={handleClick} {...props}>
      {children}
    </button>
  )
}
