const ARROWS = [
  { key: 'up', glyph: '▲' },
  { key: 'left', glyph: '◀' },
  { key: 'right', glyph: '▶' },
  { key: 'down', glyph: '▼' },
]

/** Buttons that act once per press, or set `held.current[key]` while they are down. */
function touchHandlers(press, key, held) {
  const stop = (event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  if (typeof press === 'function') {
    // touchstart cancels the click that would follow, so a tap counts once
    return {
      onTouchStart: (event) => { stop(event); press() },
      onClick: (event) => { stop(event); press() },
    }
  }
  const set = (value) => (event) => { stop(event); held.current[key] = value }
  return {
    onPointerDown: set(true),
    onPointerUp: set(false),
    onPointerCancel: set(false),
    onPointerLeave: set(false),
  }
}

/**
 * On-screen controls for touch devices.
 *
 * dpad: which directions exist, e.g. { left: true, up: handler }.
 * actions: { label, key } to hold, { label, onPress } to tap.
 * `keysHeldRef` is only needed for buttons that are held.
 */
export default function MobileGamepad({ keysHeldRef, dpad = {}, actions = [] }) {
  return (
    <div className="gamepad">
      <div className="gamepad__dpad" data-unused={Object.keys(dpad).length === 0}>
        <span className="gamepad__center" />
        {ARROWS.map(({ key, glyph }) =>
          dpad[key] ? (
            <button
              key={key}
              type="button"
              data-key={key}
              aria-label={key}
              {...touchHandlers(dpad[key], key, keysHeldRef)}
            >
              {glyph}
            </button>
          ) : null,
        )}
      </div>
      <div className="gamepad__actions">
        {actions.map(({ label, key, onPress }) => (
          <button key={label} type="button" {...touchHandlers(onPress, key, keysHeldRef)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
