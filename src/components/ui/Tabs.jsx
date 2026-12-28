import { playBeep } from '../../lib/beep.js'

/** `small` is for filters inside a view, the default is for switching views. */
export function Tabs({ tabs, activeTab, onChange, small = false }) {
  const select = (id) => {
    playBeep(800, 25, 'square')
    onChange(id)
  }

  return (
    <div className={`tabs ${small ? 'tabs--small' : ''}`} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          disabled={tab.disabled}
          className="tabs__tab"
          onClick={() => select(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
