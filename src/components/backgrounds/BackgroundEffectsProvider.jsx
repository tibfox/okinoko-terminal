import { createContext } from 'preact'
import { useContext, useMemo, useState } from 'preact/hooks'
import { getCookie, setCookie } from '../../lib/cookies.js'
import ColorBendsEffect from './ColorBendsEffect.jsx'
import FaultyTerminalEffect from './FaultyTerminalEffect.jsx'
import ThreadsEffect from './ThreadsEffect.jsx'
import TwinkleGridEffect from './TwinkleGridEffect.jsx'

export const BACKGROUND_EFFECTS = [
  { id: 'none', label: 'Dark screen', description: 'No effect.', component: null },
  { id: 'color-bends', label: 'Phosphor clouds', description: 'Slow glowing balls.', component: ColorBendsEffect },
  { id: 'threads', label: 'Threads', description: 'Vertical light threads drifting by.', component: ThreadsEffect },
  { id: 'terminal', label: 'Faulty tube', description: 'Flickering scanlines.', component: FaultyTerminalEffect },
  { id: 'twinkle-grid', label: 'Twinkle grid', description: 'A grid of twinkling pixels.', component: TwinkleGridEffect },
]

const COOKIE = 'okinoko_terminal_background_effect'

const savedEffect = () => {
  const id = getCookie(COOKIE)
  return BACKGROUND_EFFECTS.some((effect) => effect.id === id) ? id : 'none'
}

const BackgroundEffectsContext = createContext({ activeEffectId: 'none', setActiveEffectId: () => {} })

export function BackgroundEffectsProvider({ children }) {
  const [activeEffectId, setActive] = useState(savedEffect)

  const value = useMemo(
    () => ({
      activeEffectId,
      setActiveEffectId: (id) => {
        setActive(id)
        setCookie(COOKIE, id, 365)
      },
    }),
    [activeEffectId],
  )

  return <BackgroundEffectsContext.Provider value={value}>{children}</BackgroundEffectsContext.Provider>
}

export const useBackgroundEffects = () => useContext(BackgroundEffectsContext)
