import { useContext, useState } from 'preact/hooks'
import { PopupContext } from '../../../popup/context.js'
import { getSoundEnabled, playBeep, setSoundEnabled } from '../../../lib/beep.js'
import { ACCENTS, getSavedAccent, saveAccent } from '../../../lib/theme.js'
import { useDeviceBreakpoint } from '../../../hooks/useDeviceBreakpoint.js'
import { BACKGROUND_EFFECTS, useBackgroundEffects } from '../../backgrounds/BackgroundEffectsProvider.jsx'
import { DebugConsoleContent } from '../../DebugConsole.jsx'
import { notify } from '../../../lib/dialog.js'
import { areAlertsOn, canNotify, setAlertsOn } from '../../../lib/notifications.js'
import Button from '../../ui/Button.jsx'
import Switch from '../../ui/Switch.jsx'
import { NETWORK_TYPE_LABELS, NETWORK_TYPES, useNetworkType } from '../providers/NetworkTypeProvider.jsx'
import AboutContent from './AboutContent.jsx'

function ThemePicker() {
  const [accent, setAccent] = useState(getSavedAccent)
  const pick = (value) => {
    setAccent(value)
    saveAccent(value)
  }
  return (
    <div className="swatches">
      {ACCENTS.map(({ label, value }) => (
        <button
          key={value}
          type="button"
          className="swatch"
          style={{ background: value }}
          aria-label={label}
          aria-pressed={accent === value}
          title={label}
          onClick={() => pick(value)}
        />
      ))}
      <label className="swatch swatch--custom" title="Custom colour">
        <span className="visually-hidden">Custom colour</span>
        <input type="color" value={accent} onInput={(event) => pick(event.target.value)} />
      </label>
    </div>
  )
}

export default function SystemPanel() {
  const { openPopup } = useContext(PopupContext)
  const isMobile = useDeviceBreakpoint()
  const { networkType, setNetworkType } = useNetworkType()
  const { activeEffectId, setActiveEffectId } = useBackgroundEffects()
  const [sound, setSound] = useState(getSoundEnabled)
  const [alerts, setAlerts] = useState(areAlertsOn)

  const toggleSound = (on) => {
    setSound(on)
    setSoundEnabled(on)
    playBeep(800, 100)
  }

  const toggleAlerts = async (on) => {
    const isOn = await setAlertsOn(on)
    setAlerts(isOn)
    if (on && !isOn) notify('Your browser blocks notifications for this site. Allow them in the site settings and try again.')
  }

  return (
    <>
      <h3>Network</h3>
      <div className="row gap-1">
        {Object.values(NETWORK_TYPES).map((type) => (
          <Button key={type} small className="grow" active={networkType === type} onClick={() => setNetworkType(type)}>
            {NETWORK_TYPE_LABELS[type]}
          </Button>
        ))}
      </div>

      <h3>Phosphor</h3>
      <ThemePicker />

      <Switch name="Sound" checked={sound} onChange={toggleSound} beep={false} />
      {canNotify() && (
        <>
          <Switch name="Alerts" checked={alerts} onChange={toggleAlerts} />
          <span className="dim small">Tells you when it is your turn or a lottery is drawn, as long as the terminal is open in a tab.</span>
        </>
      )}

      {!isMobile && (
        <>
          <h3>Background</h3>
          {BACKGROUND_EFFECTS.map((effect) => (
            <button
              key={effect.id}
              type="button"
              className="menu-item"
              aria-selected={activeEffectId === effect.id}
              onClick={() => setActiveEffectId(effect.id)}
            >
              <span>{effect.label}</span>
              <span className="menu-item__note">{effect.description}</span>
            </button>
          ))}
        </>
      )}

      <div className="row gap-1">
        <Button
          small
          className="grow"
          onClick={() => openPopup({ title: 'Debug Console', body: () => <DebugConsoleContent />, width: '70vw' })}
        >
          Debug console
        </Button>
        {isMobile && (
          <Button small className="grow" onClick={() => openPopup({ title: 'About Ōkinoko', body: () => <AboutContent /> })}>
            About
          </Button>
        )}
      </div>
    </>
  )
}
