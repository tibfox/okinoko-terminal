/** Block-character style progress bar, drawn with CSS so it always fits its box. */
export default function Meter({ percent, label }) {
  const value = Math.min(100, Math.max(0, percent || 0))
  return (
    <div className="meter" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="meter__fill" style={{ width: `${value}%` }} />
    </div>
  )
}
