import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { confirmDialog } from '../lib/dialog.js'
import { PopupContext } from './context.js'

const ASK_IN_PROGRESS = 'Are you sure you want to close? The current operation is still in progress.'
const ASK_LOSE_CHANGES = 'Are you sure you want to close? Your changes will be lost.'

/**
 * One popup at a time.
 *
 * openPopup({
 *   title,
 *   body,              node, or a function rendered again every second
 *   width,             CSS width on desktop
 *   onClose,
 *   confirmClose,      () => false | true | 'question', asked before any close
 *   confirmOnBackdrop, ask before a click outside (or Escape) closes it
 * })
 */
export function PopupProvider({ children }) {
  const [popup, setPopup] = useState(null)
  const popupRef = useRef(null)
  popupRef.current = popup

  const openPopup = useCallback((options) => setPopup({ ...options, key: Date.now() }), [])

  const closePopup = useCallback(async () => {
    const closing = popupRef.current
    if (!closing) return
    const question = closing.confirmClose?.()
    if (question && !(await confirmDialog(typeof question === 'string' ? question : ASK_IN_PROGRESS))) return
    closing.onClose?.()
    setPopup((current) => (current === closing ? null : current))
  }, [])

  const dismiss = useCallback(async () => {
    if (popupRef.current?.confirmOnBackdrop && !(await confirmDialog(ASK_LOSE_CHANGES))) return
    closePopup()
  }, [closePopup])

  const context = useMemo(() => ({ openPopup, closePopup }), [openPopup, closePopup])

  return (
    <PopupContext.Provider value={context}>
      {children}
      {popup && <Popup key={popup.key} popup={popup} onClose={closePopup} onDismiss={dismiss} />}
    </PopupContext.Provider>
  )
}

function Popup({ popup, onClose, onDismiss }) {
  const { title, body, width } = popup
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [, setTick] = useState(0)

  // Bodies are closures over the opener's state, so they are re-run regularly.
  useEffect(() => {
    const id = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onDismiss])

  const startDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    const from = { x: event.clientX - offset.x, y: event.clientY - offset.y }
    const move = (e) => setOffset({ x: e.clientX - from.x, y: Math.max(e.clientY - from.y, -window.innerHeight / 3) })
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  return (
    <div
      className="backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div
        className="popup"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        style={{ '--popup-width': width, translate: `${offset.x}px ${offset.y}px` }}
      >
        <div className="window__bar" onPointerDown={startDrag}>
          <span className="window__title">{title}</span>
          <span className="window__controls" onPointerDown={(event) => event.stopPropagation()}>
            <button type="button" onClick={onClose} aria-label="Close popup" title="Close">[X]</button>
          </span>
        </div>
        <div className="popup__body">{typeof body === 'function' ? body() : body}</div>
      </div>
    </div>
  )
}
