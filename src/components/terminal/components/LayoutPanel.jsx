import { useState } from 'preact/hooks'
import { confirmDialog } from '../../../lib/dialog.js'
import Button from '../../ui/Button.jsx'
import IconButton from '../../ui/IconButton.jsx'
import { LAYOUT_PRESETS } from '../layout.js'
import { useWindows } from '../providers/WindowProvider.jsx'

export default function LayoutPanel({ onDone }) {
  const { savedLayouts, applyLayout, saveLayout, deleteLayout } = useWindows()
  const [name, setName] = useState('')

  const apply = (id) => {
    applyLayout(id)
    onDone()
  }

  const save = (event) => {
    event.preventDefault()
    saveLayout(name || `Layout ${savedLayouts.length + 1}`)
    setName('')
  }

  const remove = async (layout) => {
    if (await confirmDialog(`Delete the layout "${layout.label}"?`)) deleteLayout(layout.id)
  }

  return (
    <>
      <h3>Layout</h3>
      {LAYOUT_PRESETS.map((preset) => (
        <button key={preset.id} type="button" className="menu-item" onClick={() => apply(preset.id)}>
          <span>{preset.label}</span>
          <span className="menu-item__note">{preset.description}</span>
        </button>
      ))}
      {savedLayouts.length > 0 && <h3>Saved</h3>}
      {savedLayouts.map((layout) => (
        <div key={layout.id} className="row gap-1">
          <button type="button" className="menu-item grow" onClick={() => apply(layout.id)}>{layout.label}</button>
          <IconButton small title={`Delete ${layout.label}`} onClick={() => remove(layout)}>x</IconButton>
        </div>
      ))}
      <form className="row gap-1" onSubmit={save}>
        <input
          className="input grow"
          aria-label="Layout name"
          placeholder="Name this layout"
          maxLength={40}
          value={name}
          onInput={(event) => setName(event.target.value)}
        />
        <Button type="submit" small>Save</Button>
      </form>
    </>
  )
}
