/** Clickable card: a title, who made it, a few facts and a line at the bottom. */
export default function InfoCard({ title, by, facts, footer, footerTone = 'accent', onClick }) {
  return (
    <button type="button" className="info-card" onClick={onClick}>
      <span className="info-card__title">{title}</span>
      <span className="dim">by @{String(by || 'unknown').replace(/^hive:/i, '')}</span>
      {facts.map(([label, value]) => (
        <span key={label} className="info-card__fact">
          <span className="dim">{label}</span>
          <span>{value}</span>
        </span>
      ))}
      {footer && <span className={`info-card__footer ${footerTone}`}>{footer}</span>}
    </button>
  )
}
