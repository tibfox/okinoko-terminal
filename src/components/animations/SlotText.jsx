import { useEffect, useState } from 'preact/hooks'

const GLYPHS = '!#$&*+<>?'
const FRAME_MS = 50

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

/**
 * Text that settles from random glyphs, left to right, when it changes and
 * again every `interval` seconds.
 */
export default function SlotText({ text, interval = 60, baseDuration = 100, charDuration = 30 }) {
  const [shown, setShown] = useState(text)

  useEffect(() => {
    setShown(text)
    if (prefersReducedMotion()) return undefined

    let frames = null
    const spin = () => {
      const startedAt = Date.now()
      clearInterval(frames)
      frames = setInterval(() => {
        const settled = (Date.now() - startedAt - baseDuration) / charDuration
        if (settled >= text.length) {
          clearInterval(frames)
          setShown(text)
          return
        }
        setShown([...text].map((char, i) => (char === ' ' || i < settled ? char : randomGlyph())).join(''))
      }, FRAME_MS)
    }

    spin()
    const repeat = setInterval(spin, interval * 1000)
    return () => {
      clearInterval(frames)
      clearInterval(repeat)
    }
  }, [text, interval, baseDuration, charDuration])

  return <span aria-hidden="true">{shown}</span>
}
