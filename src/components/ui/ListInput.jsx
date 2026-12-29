import { useState } from 'preact/hooks'
import Button from './Button.jsx'
import IconButton from './IconButton.jsx'

/**
 * Editable list of strings: add, click to edit, remove.
 * @param {Function} validateItem (item) => boolean
 * @param {Function} normalizeItem (item) => string, applied before validating
 */
export default function ListInput({
  items = [],
  onChange,
  placeholder = 'Enter value',
  emptyMessage = 'No items yet',
  validateItem = () => true,
  normalizeItem = (item) => item,
}) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(null) // { index, value }

  const accept = (value) => {
    const item = normalizeItem(value.trim())
    return item && validateItem(item) ? item : null
  }

  const add = () => {
    const item = accept(draft)
    if (!item) return
    onChange([...items, item])
    setDraft('')
  }

  const saveEdit = () => {
    const item = accept(editing.value)
    if (!item) return
    onChange(items.map((old, i) => (i === editing.index ? item : old)))
    setEditing(null)
  }

  const remove = (index) => {
    onChange(items.filter((_, i) => i !== index))
    setEditing(null)
  }

  const onKeyDown = (submit) => (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    }
    if (event.key === 'Escape' && editing) {
      event.stopPropagation()
      setEditing(null)
    }
  }

  return (
    <div className="list-input">
      {items.length === 0 && <span className="dim">{emptyMessage}</span>}
      {items.map((item, index) =>
        editing?.index === index ? (
          <div key={index} className="list-input__row">
            <input
              type="text"
              className="input"
              value={editing.value}
              onInput={(event) => setEditing({ index, value: event.target.value })}
              onKeyDown={onKeyDown(saveEdit)}
              placeholder={placeholder}
              autoFocus
            />
            <Button small onClick={saveEdit} disabled={!editing.value.trim()}>Save</Button>
            <Button small variant="quiet" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        ) : (
          <div key={index} className="list-input__row list-input__row--item">
            <button
              type="button"
              className="list-input__item"
              title="Edit"
              onClick={() => setEditing({ index, value: item })}
            >
              {item}
            </button>
            <IconButton small variant="quiet" title={`Remove ${item}`} onClick={() => remove(index)}>x</IconButton>
          </div>
        ),
      )}
      <div className="list-input__row">
        <input
          type="text"
          className="input"
          value={draft}
          onInput={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown(add)}
          placeholder={placeholder}
        />
        <Button small onClick={add} disabled={!draft.trim()}>Add</Button>
      </div>
    </div>
  )
}
