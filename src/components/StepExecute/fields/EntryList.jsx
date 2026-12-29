import { useState } from 'preact/hooks'
import Button from '../../ui/Button.jsx'
import IconButton from '../../ui/IconButton.jsx'

/**
 * A list whose entries have several inputs: add, click to edit, remove.
 *
 * emptyEntry: what the inputs start with.
 * renderEditor(entry, update): the inputs; update({ field: value }) changes the draft.
 * accept(entry): the finished entry, or null while it is incomplete.
 */
export default function EntryList({
  entries, onChange, emptyEntry, renderEntry, renderEditor, accept, emptyMessage, addLabel = 'Add', canAdd = true,
}) {
  const [draft, setDraft] = useState(emptyEntry)
  const [editing, setEditing] = useState(null) // { index, entry }

  const add = () => {
    const entry = accept(draft)
    if (!entry) return
    onChange([...entries, entry])
    setDraft(emptyEntry)
  }

  const save = () => {
    const entry = accept(editing.entry)
    if (!entry) return
    onChange(entries.map((old, index) => (index === editing.index ? entry : old)))
    setEditing(null)
  }

  const remove = (index) => {
    onChange(entries.filter((_, i) => i !== index))
    setEditing(null)
  }

  const onEnter = (submit) => (event) => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return
    event.preventDefault()
    submit()
  }

  return (
    <div className="list-input">
      {entries.length === 0 && <span className="dim">{emptyMessage}</span>}
      {entries.map((entry, index) =>
        editing?.index === index ? (
          <div key={index} className="list-input__row wrap" onKeyDown={onEnter(save)}>
            {renderEditor(editing.entry, (change) => setEditing({ index, entry: { ...editing.entry, ...change } }), index)}
            <Button small onClick={save} disabled={!accept(editing.entry)}>Save</Button>
            <Button small variant="quiet" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        ) : (
          <div key={index} className="list-input__row list-input__row--item">
            <button type="button" className="list-input__item" title="Edit" onClick={() => setEditing({ index, entry })}>
              {renderEntry(entry)}
            </button>
            <IconButton small variant="quiet" title="Remove" onClick={() => remove(index)}>x</IconButton>
          </div>
        ),
      )}
      {canAdd && (
        <div className="list-input__row wrap" onKeyDown={onEnter(add)}>
          {renderEditor(draft, (change) => setDraft((prev) => ({ ...prev, ...change })), null)}
          <Button small onClick={add} disabled={!accept(draft)}>{addLabel}</Button>
        </div>
      )}
    </div>
  )
}
