import { useEffect, useRef, useState } from 'preact/hooks'

export default function Dropdown({
  options = [],
  value,
  onChange,
  placeholder = 'Select…',
  title,
  compact = false,
  style,
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const isSelected = (option) => String(option.value) === String(value)
  const selected = options.find(isSelected)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  const select = (option) => {
    onChange?.(option.value)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className={`dropdown ${compact ? 'dropdown--compact' : ''}`} style={style} title={title}>
      <button
        type="button"
        className="dropdown__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={selected ? 'dropdown__value' : 'dropdown__value dim'}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="dropdown__arrow" aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="dropdown__menu" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={isSelected(option)}
              className="menu-item"
              onClick={() => select(option)}
              title={option.title}
            >
              <span>{option.label ?? option.value}</span>
              {option.subtitle && <span className="menu-item__note">{option.subtitle}</span>}
            </button>
          ))}
          {options.length === 0 && <div className="dim">No options available.</div>}
        </div>
      )}
    </div>
  )
}
