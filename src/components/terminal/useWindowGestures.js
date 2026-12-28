import { useEffect, useRef, useState } from 'preact/hooks'

/**
 * Pointer dragging. `start(event, onMove)` calls onMove(dx, dy) with the
 * distance from where the pointer went down until it is released.
 */
export function usePointerDrag() {
  const [isDragging, setIsDragging] = useState(false)
  const stopRef = useRef(null)

  useEffect(() => () => stopRef.current?.(), [])

  const start = (event, onMove) => {
    if (event.button !== 0) return
    event.preventDefault()
    const from = { x: event.clientX, y: event.clientY }
    const move = (e) => onMove(e.clientX - from.x, e.clientY - from.y)
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      stopRef.current = null
      setIsDragging(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    stopRef.current = stop
    setIsDragging(true)
  }

  return { isDragging, start }
}
