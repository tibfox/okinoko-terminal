const PIXELS = Array.from({ length: 80 * 45 })

export default function TwinkleGridEffect() {
  return (
    <div className="twinkle-grid">
      {PIXELS.map((_, i) => (
        <div key={i} className="twinkle-pixel" />
      ))}
    </div>
  )
}
