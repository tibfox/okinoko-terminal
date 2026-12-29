import { useRef, useEffect, useState, useCallback } from 'preact/hooks'

const MIN_WIDTH = 160
const BORDER = 2

/** Canvas can't take `var(--x)`: let the canvas element compute the colour for us. */
const resolveColor = (canvas, color) => {
  if (!color.startsWith('var(')) return color
  canvas.style.color = color
  return getComputedStyle(canvas).color
}

/**
 * PixelCanvas - A reusable pixel art canvas component with responsive sizing
 *
 * @param {number} gridWidth - Width of the game grid in cells
 * @param {number} gridHeight - Height of the game grid in cells
 * @param {number} cellSize - Size of each cell in pixels (default: 8)
 * @param {string} backgroundColor - Background color for the canvas
 * @param {function} onRender - Callback function that receives (ctx, drawHelpers) to render the game
 * @param {function} onClick - Click handler for the canvas
 * @param {any} renderDeps - Dependencies that trigger re-render (pass state values that affect rendering)
 * @param {any} overlay - Optional overlay content to display on top of the canvas
 */
export default function PixelCanvas({
  gridWidth,
  gridHeight,
  cellSize = 8,
  backgroundColor = 'var(--well)',
  onRender,
  onClick,
  renderDeps,
  overlay = null,
}) {
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const [scale, setScale] = useState(1)

  // Native canvas dimensions
  const nativeWidth = gridWidth * cellSize
  const nativeHeight = gridHeight * cellSize

  // Fill the stage, keeping the proportions
  useEffect(() => {
    const stage = stageRef.current
    const observer = new ResizeObserver(() => {
      const fitting = Math.min((stage.clientWidth - BORDER) / nativeWidth, (stage.clientHeight - BORDER) / nativeHeight)
      setScale(Math.max(fitting, MIN_WIDTH / nativeWidth))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [nativeWidth, nativeHeight])

  // Draw helpers passed to onRender callback
  const createDrawHelpers = useCallback((ctx) => {
    const colors = new Map()
    const colorOf = (color) => {
      if (!colors.has(color)) colors.set(color, resolveColor(ctx.canvas, color))
      return colors.get(color)
    }

    return {
      // Draw a single cell with solid color
      drawCell: (gridX, gridY, color) => {
        ctx.fillStyle = colorOf(color)
        ctx.fillRect(gridX * cellSize, gridY * cellSize, cellSize, cellSize)
      },

      // Draw a pixel pattern at a grid position
      // Pattern is an array of arrays (rows) with 1s and 0s
      drawPattern: (pattern, gridX, gridY, color) => {
        const baseX = gridX * cellSize
        const baseY = gridY * cellSize
        const patternHeight = pattern.length
        const patternWidth = pattern[0]?.length || 0

        ctx.fillStyle = colorOf(color)
        for (let py = 0; py < patternHeight; py++) {
          for (let px = 0; px < patternWidth; px++) {
            if (pattern[py][px]) {
              ctx.fillRect(baseX + px, baseY + py, 1, 1)
            }
          }
        }
      },

      // Draw a rectangle (multiple cells)
      drawRect: (gridX, gridY, width, height, color) => {
        ctx.fillStyle = colorOf(color)
        ctx.fillRect(gridX * cellSize, gridY * cellSize, width * cellSize, height * cellSize)
      },

      // Draw a thin border (half cell width = 4 pixels)
      // position: 'top', 'bottom', 'left', 'right'
      // length: number of cells the border spans
      // offset: starting cell position
      drawThinBorder: (position, length, offset, color, gaps = []) => {
        ctx.fillStyle = colorOf(color)
        const thickness = Math.floor(cellSize / 2) // 4 pixels for 8px cells

        for (let i = 0; i < length; i++) {
          // Skip if this position is in the gaps array
          if (gaps.includes(offset + i)) continue

          if (position === 'top') {
            ctx.fillRect((offset + i) * cellSize, 0, cellSize, thickness)
          } else if (position === 'bottom') {
            ctx.fillRect((offset + i) * cellSize, (gridHeight * cellSize) - thickness, cellSize, thickness)
          } else if (position === 'left') {
            ctx.fillRect(0, (offset + i) * cellSize, thickness, cellSize)
          } else if (position === 'right') {
            ctx.fillRect((gridWidth * cellSize) - thickness, (offset + i) * cellSize, thickness, cellSize)
          }
        }
      },

      // Draw text at a pixel position
      drawText: (text, x, y, color, font = '8px monospace') => {
        ctx.fillStyle = colorOf(color)
        ctx.font = font
        ctx.fillText(text, x, y)
      },

      // Clear the entire canvas
      clear: () => {
        ctx.fillStyle = colorOf(backgroundColor)
        ctx.fillRect(0, 0, nativeWidth, nativeHeight)
      },

      // Get the canvas context for advanced operations
      getContext: () => ctx,

      // Set fill style with CSS variable resolution (without drawing)
      setFillStyle: (color) => {
        ctx.fillStyle = colorOf(color)
      },

      // Canvas dimensions
      width: nativeWidth,
      height: nativeHeight,
      gridWidth,
      gridHeight,
      cellSize,
    }
  }, [cellSize, backgroundColor, nativeWidth, nativeHeight, gridWidth, gridHeight])

  // Render effect
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !onRender) return

    const ctx = canvas.getContext('2d')
    const helpers = createDrawHelpers(ctx)

    // Clear canvas
    helpers.clear()

    // Call the render callback
    onRender(ctx, helpers)
  }, [onRender, createDrawHelpers, renderDeps])

  return (
    <div ref={stageRef} className="arcade__stage">
      <div className="arcade__canvas" onClick={onClick}>
        <canvas
          ref={canvasRef}
          width={nativeWidth}
          height={nativeHeight}
          style={{ width: nativeWidth * scale, height: nativeHeight * scale, background: backgroundColor }}
        />
        {overlay}
      </div>
    </div>
  )
}
