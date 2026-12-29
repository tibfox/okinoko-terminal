import { useContext, useEffect, useRef, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { PopupContext } from '../../popup/context.js'
import { TransactionContext } from '../../transactions/context.js'
import { playBeep } from '../../lib/beep.js'
import CommandLine from './CommandLine.jsx'
import AccountDataPanel from './SubTerminals/AccountDataPanel.jsx'
import MonitorPanel from './SubTerminals/MonitorPanel.jsx'
import TransactionList from './components/TransactionList.jsx'
import AboutContent from './components/AboutContent.jsx'
import LayoutPanel from './components/LayoutPanel.jsx'
import SystemPanel from './components/SystemPanel.jsx'
import { useAccountActions } from './useAccountActions.jsx'
import { WINDOW_IDS, WINDOWS } from './layout.js'
import { useWindows } from './providers/WindowProvider.jsx'

const usePendingCount = () => {
  const { state } = useContext(TransactionContext)
  return state.queue.filter((tx) => tx.status === 'pending').length
}

const Key = ({ name, label, active, ...props }) => (
  <button type="button" className={`key ${active ? 'key--active' : ''}`} aria-pressed={active} {...props}>
    {name && <span className="key__name">{name}</span>}
    {label}
  </button>
)

export function DesktopStatusLine() {
  const { user } = useAioha()
  const { openPopup } = useContext(PopupContext)
  const { windows, stack, focusMode, show, minimize, toggleFocusMode } = useWindows()
  const { openDeposit } = useAccountActions()
  const pendingCount = usePendingCount()
  const [menu, setMenu] = useState(null)
  const barRef = useRef(null)

  const toggleMenu = (name) => setMenu((current) => (current === name ? null : name))
  const openAbout = () => openPopup({ title: 'About Ōkinoko', body: () => <AboutContent /> })

  const keys = {
    F1: openAbout,
    F2: () => toggleMenu('layout'),
    F4: toggleFocusMode,
    F8: () => toggleMenu('system'),
    ...(user ? { F9: openDeposit } : {}),
  }
  const keysRef = useRef(keys)
  keysRef.current = keys

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      if (event.key === 'Escape') setMenu(null)
      const action = keysRef.current[event.key]
      if (!action) return
      event.preventDefault()
      playBeep(600, 25, 'square')
      action()
    }
    const onPointerDown = (event) => {
      if (!barRef.current?.contains(event.target)) setMenu(null)
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [])

  const toggleWindow = (id) => {
    if (!windows[id].minimized && stack.at(-1) === id) minimize(id)
    else show(id)
  }

  return (
    <footer className="statusline" ref={barRef}>
      <Key name="F1" label="About" onClick={keys.F1} />
      <Key name="F2" label="Layout" active={menu === 'layout'} onClick={keys.F2} />
      <Key name="F4" label="Focus" active={focusMode} onClick={keys.F4} />
      <Key name="F8" label="System" active={menu === 'system'} onClick={keys.F8} />
      {user && <Key name="F9" label="Deposit" onClick={keys.F9} />}
      <span className="statusline__spacer" />
      <span className="statusline__label">Windows:</span>
      {WINDOW_IDS.map((id) => (
        <Key
          key={id}
          label={id === 'tx-monitor' && pendingCount > 0 ? `${WINDOWS[id].label}(${pendingCount})` : WINDOWS[id].label}
          active={!windows[id].minimized}
          title={windows[id].minimized ? `Open ${WINDOWS[id].label}` : `Minimize ${WINDOWS[id].label}`}
          onClick={() => toggleWindow(id)}
        />
      ))}
      <span className="statusline__cursor" aria-hidden="true" />
      {menu && (
        <div className={`statusmenu statusmenu--${menu}`}>
          {menu === 'layout' ? <LayoutPanel onDone={() => setMenu(null)} /> : <SystemPanel />}
        </div>
      )}
    </footer>
  )
}

/** Phones have no floating windows: the same panels open as full-width popups. */
export function MobileStatusLine() {
  const { openPopup } = useContext(PopupContext)
  const pendingCount = usePendingCount()
  const open = (title, Panel) => openPopup({ title, body: () => <Panel /> })

  return (
    <footer className="statusline statusline--mobile">
      <Key label="Account" onClick={() => open('Account', AccountDataPanel)} />
      <Key label={pendingCount > 0 ? `Tx(${pendingCount})` : 'Tx'} onClick={() => open('Transactions', TransactionList)} />
      <Key label="Monitor" onClick={() => open('Chain monitor', MonitorPanel)} />
      <Key label="System" onClick={() => open('System', SystemPanel)} />
      <Key label=">_" aria-label="Command line" onClick={() => open('Command line', CommandLine)} />
    </footer>
  )
}
