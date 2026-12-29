export const PIE_COLORS = ['var(--accent)', 'var(--info)', 'var(--ok)', 'var(--alt)', 'var(--err)', 'var(--bright)', 'var(--line-strong)']

/** Ring chart; the parts' percentages add up to 100 at most. */
export default function PollPie({ parts, size = 120 }) {
  const radius = size * 0.27
  const strokeWidth = Math.max(8, size * 0.13)
  const center = size / 2
  const circumference = 2 * Math.PI * radius
  const ring = { cx: center, cy: center, r: radius, fill: 'none', strokeWidth }
  let turned = 0

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Votes">
      <circle {...ring} stroke="var(--line-soft)" />
      {parts.map((part, index) => {
        const share = Math.max(0, Math.min(100, part.percent || 0)) / 100
        const rotate = -90 + turned * 360
        turned += share
        return (
          <circle
            key={index}
            {...ring}
            stroke={PIE_COLORS[index % PIE_COLORS.length]}
            strokeDasharray={`${share * circumference} ${circumference}`}
            transform={`rotate(${rotate} ${center} ${center})`}
          />
        )
      })}
    </svg>
  )
}
