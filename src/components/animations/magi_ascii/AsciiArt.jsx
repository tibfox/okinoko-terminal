import { useRef } from 'preact/hooks'
import { useElementSize } from '../../terminal/desktopArea.js'
import { magiAsciiArt } from './art.js'

const lines = magiAsciiArt.split('\n').filter(Boolean)
const COLUMNS = Math.max(...lines.map((line) => line.length))
const CHAR_WIDTH = 0.602 // of the font size, for the monospace fallback stack
const LINE_HEIGHT = 0.95
const MAX_FONT_PX = 14

/** The Magi mark, scaled to fill whatever box it is given. */
export default function AsciiArt() {
  const boxRef = useRef(null)
  const size = useElementSize(boxRef)
  const fontSize = size
    ? Math.min(size.width / (COLUMNS * CHAR_WIDTH), size.height / (lines.length * LINE_HEIGHT), MAX_FONT_PX)
    : 0

  return (
    <div className="ascii" ref={boxRef} aria-hidden="true">
      <pre style={{ fontSize, lineHeight: LINE_HEIGHT }}>{lines.join('\n')}</pre>
    </div>
  )
}
