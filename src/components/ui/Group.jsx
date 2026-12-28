import InfoIcon from './InfoIcon.jsx'

/** Collapsible group with a count, for the tile lists. Renders nothing when empty. */
export default function Group({ title, count, hint, collapsed, onToggle, children }) {
  if (count === 0) return null
  return (
    <section className="group">
      <div className="group__header">
        <button type="button" className="group__toggle" aria-expanded={!collapsed} onClick={onToggle}>
          <span aria-hidden="true">{collapsed ? '[+]' : '[-]'}</span> {title} ({count})
        </button>
        {hint && <InfoIcon tooltip={hint} />}
      </div>
      {!collapsed && children}
    </section>
  )
}
