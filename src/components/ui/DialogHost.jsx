import { useEffect, useRef, useState } from 'preact/hooks'
import { closeDialog, subscribeDialog } from '../../lib/dialog.js'
import Button from './Button.jsx'

export default function DialogHost() {
  const [dialog, setDialog] = useState(null)
  const boxRef = useRef(null)

  useEffect(() => subscribeDialog(setDialog), [])

  useEffect(() => {
    if (!dialog) return undefined
    boxRef.current?.querySelector('.btn--primary')?.focus()
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      closeDialog(false)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [dialog])

  if (!dialog) return null

  return (
    <div className="backdrop backdrop--dialog">
      <div className="popup popup--dialog" role="alertdialog" aria-modal="true" aria-label={dialog.title} ref={boxRef}>
        <div className="window__bar">
          <span className="window__title">{dialog.title}</span>
        </div>
        <div className="popup__body popup__body--text">{dialog.message}</div>
        <div className="popup__actions">
          {dialog.cancelLabel && <Button onClick={() => closeDialog(false)}>{dialog.cancelLabel}</Button>}
          <Button variant="primary" onClick={() => closeDialog(true)}>{dialog.confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
