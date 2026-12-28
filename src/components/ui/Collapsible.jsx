import { useState } from 'preact/hooks'

const readCollapsed = (key, fallback) => {
  try {
    const saved = key && localStorage.getItem(key)
    return saved ? saved === '1' : fallback
  } catch {
    return fallback
  }
}

/** A panel that folds away. With a `storageKey` it stays the way the user left it. */
export function Collapsible({ title, children, defaultCollapsed = false, maxContentHeight, storageKey }) {
  const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey, defaultCollapsed))

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    if (!storageKey) return
    try {
      localStorage.setItem(storageKey, next ? '1' : '0')
    } catch {
      // private mode: the panel just forgets
    }
  }

  return (
    <section className="panel">
      <button type="button" className="panel__header" aria-expanded={!collapsed} onClick={toggle}>
        <span>{title}</span>
        <span aria-hidden="true">{collapsed ? '[+]' : '[-]'}</span>
      </button>
      {!collapsed && (
        <div className="panel__body" style={maxContentHeight ? { maxHeight: maxContentHeight } : undefined}>
          {children}
        </div>
      )}
    </section>
  )
}
