import { useContext } from 'preact/hooks'
import SlotText from '../animations/SlotText.jsx'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { DesktopAreaContext } from './desktopArea.js'
import { moveBox, pixelsToRect, rectToPixels, resizeBox, WINDOWS } from './layout.js'
import { usePointerDrag } from './useWindowGestures.js'
import { useWindows } from './providers/WindowProvider.jsx'

/**
 * One terminal window: movable and resizable on desktop, a full screen on
 * phones. Minimised windows stay mounted, they only leave the desktop and wait
 * on the status line.
 */
export default function TerminalWindow({ windowId = 'primary', title, children }) {
  const isMobile = useDeviceBreakpoint()
  if (isMobile) {
    return (
      <section className="window window--mobile" aria-label={title}>
        <header className="window__bar">
          <Title text={title} />
        </header>
        <div className="window__body">{children}</div>
      </section>
    )
  }
  return (
    <DesktopWindow id={windowId} title={title}>
      {children}
    </DesktopWindow>
  )
}

const Title = ({ text }) => (
  <h1 className="window__title" aria-label={text} title={text}>
    <SlotText text={text} interval={60} baseDuration={100} charDuration={20} />
  </h1>
)

function DesktopWindow({ id, title, children }) {
  const area = useContext(DesktopAreaContext)
  const { windows, stack, raise, setRect, minimize, toggleMaximize } = useWindows()
  const { isDragging, start } = usePointerDrag()

  const { rect, minimized, restore } = windows[id]
  const limits = WINDOWS[id]
  const box = rectToPixels(rect, area, limits)
  const isActive = stack.at(-1) === id

  const startMove = (event) =>
    start(event, (dx, dy) => setRect(id, pixelsToRect(moveBox(box, dx, dy, area), area)))

  const startResize = (event) =>
    start(event, (dx, dy) => setRect(id, pixelsToRect(resizeBox(box, dx, dy, area, limits), area)))

  return (
    <section
      className={`window ${isActive ? 'window--active' : ''} ${isDragging ? 'window--dragging' : ''}`}
      aria-label={title}
      hidden={minimized}
      style={{ ...box, zIndex: 10 + stack.indexOf(id) }}
      onPointerDownCapture={() => raise(id)}
    >
      <header className="window__bar" onPointerDown={startMove} onDblClick={() => toggleMaximize(id)}>
        <span className="window__grip" aria-hidden="true">[≡]</span>
        <Title text={title} />
        <span className="window__controls" onPointerDown={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => minimize(id)} aria-label={`Minimize ${title}`} title="Minimize">
            [_]
          </button>
          <button
            type="button"
            onClick={() => toggleMaximize(id)}
            aria-label={`${restore ? 'Restore' : 'Maximize'} ${title}`}
            title={restore ? 'Restore' : 'Maximize'}
          >
            {restore ? '[-]' : '[+]'}
          </button>
        </span>
      </header>
      <div className="window__body">{children}</div>
      <div className="window__resize" onPointerDown={startResize} title="Resize" aria-hidden="true" />
    </section>
  )
}
