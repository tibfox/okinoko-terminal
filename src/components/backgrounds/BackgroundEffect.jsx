import { useEffect, useState } from 'preact/hooks'
import { BACKGROUND_EFFECTS, useBackgroundEffects } from './BackgroundEffectsProvider.jsx'
import './background-effects.css'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Draws the chosen effect on the desktop, and stops it while nobody is looking. */
export default function BackgroundEffect() {
  const { activeEffectId } = useBackgroundEffects()
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const update = () => setPaused(document.hidden || !document.hasFocus())
    document.addEventListener('visibilitychange', update)
    window.addEventListener('blur', update)
    window.addEventListener('focus', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('blur', update)
      window.removeEventListener('focus', update)
    }
  }, [])

  const Effect = BACKGROUND_EFFECTS.find((effect) => effect.id === activeEffectId)?.component
  if (!Effect || prefersReducedMotion()) return null

  return (
    <div className={`background-effect background-effect--${activeEffectId}`} data-paused={paused} aria-hidden="true">
      <Effect />
    </div>
  )
}
