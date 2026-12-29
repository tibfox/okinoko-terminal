import { createContext } from 'preact'
import { useLayoutEffect, useState } from 'preact/hooks'

/** Pixel size of the desktop, the area between the top bar and the status line. */
export const DesktopAreaContext = createContext({ width: 1200, height: 700 })

export function useElementSize(ref) {
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const measure = () => {
      const width = node.clientWidth
      const height = node.clientHeight
      setSize((prev) => (prev?.width === width && prev?.height === height ? prev : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return size
}
