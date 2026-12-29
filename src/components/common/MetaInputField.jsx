import { useState, useEffect } from 'react'
import Button from '../ui/Button.jsx'
import Switch from '../ui/Switch.jsx'

export default function MetaInputField({
  paramName,
  paramType,
  params,
  setParams,
  metaAsArray = false,
}) {
  const [entries, setEntries] = useState([])

  // Initialize from parent
  useEffect(() => {
    const existing = params?.[paramName]
    if (existing) {
      if (Array.isArray(existing)) {
        setEntries(existing)
      } else if (typeof existing === 'object') {
        setEntries(Object.entries(existing).map(([k, v]) => ({ key: k, val: v })))
      }
    }
  }, [paramName])

  // Push updates up to parent
  useEffect(() => {
    if (metaAsArray) {
      setParams(prev => ({ ...prev, [paramName]: entries }))
    } else {
      const obj = entries.reduce((acc, { key, val }) => {
        if (key) acc[key] = val
        return acc
      }, {})
      setParams(prev => ({ ...prev, [paramName]: obj }))
    }
  }, [entries])

  const handleAdd = () => setEntries(prev => [...prev, { key: '', val: '' }])
  const handleRemove = (i) => setEntries(prev => prev.filter((_, idx) => idx !== i))
  const handleChange = (i, field, value) => {
    setEntries(prev => {
      const next = [...prev]
      next[i][field] = value
      return next
    })
  }

  const parseAnyValue = (input) => {
    const val = input.trim()
    if (val.toLowerCase() === 'true') return true
    if (val.toLowerCase() === 'false') return false
    if (!isNaN(val) && val !== '') return Number(val)
    return val
  }

  return (
    <div className="line p-1 mt-1 col gap-2">
      {entries.map((entry, i) => (
        <div
          key={i}
          className="flex gap-2 items-center"
        >
          {/* Key field */}
          <input
            type="text"
            placeholder="key"
            value={entry.key}
            onChange={(e) => handleChange(i, 'key', e.target.value)}
            className="input grow min-w-0"
          />

          {/* Value field */}
          {paramType === 'meta-string-bool' ? (
            <Switch
            name=''
              checked={!!entry.val}
              onChange={(val) => handleChange(i, 'val', val)}
            />
          ) : paramType === 'meta-string-int' ? (
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={entry.val}
              onChange={(e) =>
                handleChange(i, 'val', e.target.value.replace(/[^0-9]/g, ''))
              }
              className="input grow min-w-0"
            />
          ) : paramType === 'meta-string-any' ? (
            <input
              type="text"
              value={entry.val}
              onChange={(e) =>
                handleChange(i, 'val', parseAnyValue(e.target.value))
              }
              className="input grow min-w-0"
            />
          ) : (
            <input
              type="text"
              value={entry.val}
              onChange={(e) => handleChange(i, 'val', e.target.value)}
              className="input grow min-w-0"
            />
          )}

          {/* Remove button */}
          <Button small onClick={() => handleRemove(i)} className="no-shrink">
            ✖
          </Button>
        </div>
      ))}

      <Button onClick={handleAdd}>＋ Add</Button>
    </div>
  )
}
