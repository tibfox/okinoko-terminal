import { memo } from 'preact/compat'

/** Score line above a game. items: { label, value, alert } */
const GameInfoPanel = memo(({ items }) => (
  <dl className="arcade__info">
    {items.map(({ label, value, alert }) => (
      <div key={label} className={alert ? 'err' : undefined}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
))

export default GameInfoPanel
