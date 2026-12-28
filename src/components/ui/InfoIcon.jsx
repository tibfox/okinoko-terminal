import { useEffect, useId, useRef, useState } from 'preact/hooks'
import { createPortal } from 'preact/compat'

const HIDE_DELAY_MS = 120
const EDGE = 8

/** "[?]" with a tooltip on hover, focus and tap. The tooltip can hold links. */
export default function InfoIcon({ tooltip, style }) {
  const id = useId()
  const buttonRef = useRef(null)
  const hideTimer = useRef(null)
  const [anchor, setAnchor] = useState(null)

  const show = () => {
    clearTimeout(hideTimer.current)
    setAnchor(buttonRef.current.getBoundingClientRect())
  }
  const keep = () => clearTimeout(hideTimer.current)
  // The delay lets the pointer travel from the icon into the tooltip.
  const hide = () => {
    hideTimer.current = setTimeout(() => setAnchor(null), HIDE_DELAY_MS)
  }

  useEffect(() => () => clearTimeout(hideTimer.current), [])

  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className="info-icon"
        style={style}
        aria-label="More information"
        aria-describedby={anchor ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(event) => {
          event.stopPropagation()
          show()
        }}
      >
        [?]
      </button>
      {anchor &&
        createPortal(
          <Tooltip id={id} anchor={anchor} onMouseEnter={keep} onMouseLeave={hide}>
            {tooltip}
          </Tooltip>,
          document.body,
        )}
    </>
  )
}

function Tooltip({ anchor, children, ...props }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: 0, top: 0, visibility: 'hidden' })

  useEffect(() => {
    const { width, height } = ref.current.getBoundingClientRect()
    const centered = anchor.left + anchor.width / 2 - width / 2
    const above = anchor.top - height - EDGE
    setPos({
      left: Math.min(Math.max(EDGE, centered), window.innerWidth - width - EDGE),
      top: above >= EDGE ? above : anchor.bottom + EDGE,
    })
  }, [anchor])

  return (
    <div ref={ref} role="tooltip" className="tooltip" style={pos} {...props}>
      {children}
    </div>
  )
}
