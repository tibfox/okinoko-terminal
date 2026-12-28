import { useRef, useState } from 'preact/hooks'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { getCookie, setCookie } from '../../lib/cookies.js'
import { Tabs } from './Tabs.jsx'

const STEP = 0.05
const COLLAPSE_BELOW = 0.06

const readPosition = (cookie, fallback) => {
  const saved = getCookie(cookie)
  const value = Number(saved)
  return saved && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback
}

const settle = (value) => {
  if (value < COLLAPSE_BELOW) return 0
  if (value > 1 - COLLAPSE_BELOW) return 1
  return value
}

/**
 * Two panes. Desktop: side by side with a draggable divider whose position is
 * remembered in `cookie`. Phones: one pane at a time, chosen by tabs.
 */
export default function SplitView({
  cookie,
  defaultPosition = 0.5,
  left,
  right,
  tabs,
  activeTab,
  onTabChange,
}) {
  const isMobile = useDeviceBreakpoint()
  const [position, setPosition] = useState(() => readPosition(cookie, defaultPosition))
  const ref = useRef(null)

  const move = (next) => {
    const value = settle(next)
    setPosition(value)
    setCookie(cookie, value, 30)
  }

  if (isMobile) {
    const [leftTab] = tabs
    return (
      <div className="split split--mobile">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={onTabChange} />
        <div className="split__pane" hidden={activeTab !== leftTab.id}>{left}</div>
        <div className="split__pane" hidden={activeTab === leftTab.id}>{right}</div>
      </div>
    )
  }

  const startDrag = (event) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const drag = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = ref.current.getBoundingClientRect()
    move((event.clientX - box.left) / box.width)
  }

  const nudge = (event) => {
    if (event.key === 'ArrowLeft') move(position - STEP)
    if (event.key === 'ArrowRight') move(position + STEP)
  }

  return (
    <div
      ref={ref}
      className="split"
      style={{ gridTemplateColumns: `minmax(0, ${position}fr) 18px minmax(0, ${1 - position}fr)` }}
    >
      <div className="split__pane" data-collapsed={position === 0}>{left}</div>
      <div
        className="split__divider"
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(position * 100)}
        aria-label="Resize panes"
        tabIndex={0}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onKeyDown={nudge}
        onDblClick={() => move(defaultPosition)}
      />
      <div className="split__pane" data-collapsed={position === 1}>{right}</div>
    </div>
  )
}
