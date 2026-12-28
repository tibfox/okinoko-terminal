import { useEffect, useRef, useState } from 'preact/hooks'
import { useIsMobile } from './asciiGameEngine.js'

const MIN_FONT_SIZE = 4

/** Largest font size (square characters) with which the grid fits its container. */
function useFittingFontSize(containerRef, columns, rows) {
  const [fontSize, setFontSize] = useState(8)

  useEffect(() => {
    const container = containerRef.current
    const observer = new ResizeObserver(() => {
      const size = Math.floor(Math.min(container.clientWidth / columns, container.clientHeight / rows))
      setFontSize(Math.max(MIN_FONT_SIZE, size))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef, columns, rows])

  return fontSize
}

/** Frame of the ASCII games: score line, playfield, touch controls. */
export default function GameLayout({ gameWidth, gameHeight, renderGame, info, controls, onFieldClick, overlay }) {
  const fieldRef = useRef(null)
  const isMobile = useIsMobile()
  const fontSize = useFittingFontSize(fieldRef, gameWidth, gameHeight)

  return (
    <div className="arcade">
      {info}
      <div className="arcade__field" ref={fieldRef} onClick={onFieldClick}>
        <pre style={{ fontSize }}>{renderGame()}</pre>
        {overlay}
      </div>
      {isMobile && controls}
    </div>
  )
}
