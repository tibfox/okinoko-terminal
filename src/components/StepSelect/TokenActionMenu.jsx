import { useEffect, useRef, useState } from 'preact/hooks'
import { createPortal } from 'preact/compat'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import Button from '../ui/Button.jsx'

const EDGE = 8

/**
 * Actions of one table row. The menu lives in a portal, so a scrolling table
 * cannot cut it off, and opens upwards when there is no room below.
 */
export default function TokenActionMenu({ items }) {
  const [anchor, setAnchor] = useState(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const close = () => setAnchor(null)

  useEffect(() => {
    if (!anchor) return undefined
    const menu = menuRef.current
    const { width, height } = menu.getBoundingClientRect()
    const fitsBelow = anchor.bottom + height + EDGE < window.innerHeight
    menu.style.top = `${fitsBelow ? anchor.bottom + 4 : Math.max(EDGE, anchor.top - height - 4)}px`
    const rightmost = window.innerWidth - width - EDGE
    menu.style.left = `${Math.max(EDGE, Math.min(anchor.right - width, rightmost))}px`

    const onPointerDown = (event) => {
      if (!menu.contains(event.target) && !buttonRef.current?.contains(event.target)) close()
    }
    const onKeyDown = (event) => event.key === 'Escape' && close()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', close, true)
    }
  }, [anchor])

  const toggle = (event) => {
    event.stopPropagation()
    setAnchor(anchor ? null : event.currentTarget.getBoundingClientRect())
  }

  return (
    <span ref={buttonRef}>
      <Button small active={Boolean(anchor)} onClick={toggle} aria-haspopup="menu" aria-expanded={Boolean(anchor)} title="Actions">
        ...
      </Button>
      {anchor &&
        createPortal(
          <div ref={menuRef} className="action-menu" role="menu">
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={(event) => {
                  event.stopPropagation()
                  close()
                  item.onClick()
                }}
              >
                {item.icon && <FontAwesomeIcon icon={item.icon} fixedWidth />}
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </span>
  )
}
