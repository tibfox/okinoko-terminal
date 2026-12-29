/** tone: 'err' | 'warn' | 'ok' | 'dim' */
export default function Notice({ tone = 'err', children }) {
  if (!children) return null
  return (
    <div className={`notice notice--${tone}`} role={tone === 'err' ? 'alert' : undefined}>
      {children}
    </div>
  )
}
