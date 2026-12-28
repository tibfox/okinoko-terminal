import { useCallback, useContext, useEffect, useRef, useState } from 'preact/hooks'
import { clearLogs, getLogs, subscribe } from '../lib/debugConsole.js'
import { PopupContext } from '../popup/context.js'
import Button from './ui/Button.jsx'
import { Tabs } from './ui/Tabs.jsx'

const LEVELS = [
  { id: 'all', label: 'All' },
  { id: 'log', label: 'Log' },
  { id: 'info', label: 'Info' },
  { id: 'warn', label: 'Warn' },
  { id: 'error', label: 'Error' },
]

const TONE = { log: 'text', info: 'info', warn: 'warn', error: 'err', debug: 'dim' }

const timeOf = (ts) =>
  new Date(ts).toLocaleTimeString('en-US', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3,
  })

export function DebugConsoleContent() {
  const [logs, setLogs] = useState(getLogs)
  const [level, setLevel] = useState('all')
  const listRef = useRef(null)

  useEffect(() => subscribe(setLogs), [])
  useEffect(() => {
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [logs])

  const visible = level === 'all' ? logs : logs.filter((entry) => entry.level === level)

  return (
    <div className="col gap-2">
      <div className="flex wrap gap-2 items-center">
        <Tabs small tabs={LEVELS} activeTab={level} onChange={setLevel} />
        <span className="dim ml-auto">{visible.length} entries</span>
        <Button small variant="danger" onClick={clearLogs}>Clear</Button>
      </div>
      <div className="console console--tall" ref={listRef} role="log">
        {visible.length === 0 && <div className="dim">No log entries</div>}
        {visible.map((entry, i) => (
          <div key={i} className={TONE[entry.level] ?? 'text'}>
            <span className="dim">{timeOf(entry.ts)}</span> {entry.msg}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Hook to register five quick taps and Ctrl+Shift+D to open the debug console */
export function useDebugConsole() {
  const popup = useContext(PopupContext)
  const tapCount = useRef(0)
  const tapTimer = useRef(null)

  const openConsole = useCallback(() => {
    popup?.openPopup?.({
      title: 'Debug Console',
      body: () => <DebugConsoleContent />,
      width: '80vw',
    })
  }, [popup])

  useEffect(() => {
    // Ctrl+Shift+D keyboard shortcut
    const onKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') {
        e.preventDefault()
        openConsole()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    // Five quick taps on a phone (anywhere)
    const onTouchEnd = () => {
      tapCount.current++
      clearTimeout(tapTimer.current)
      if (tapCount.current >= 5) {
        tapCount.current = 0
        openConsole()
      }
      tapTimer.current = setTimeout(() => { tapCount.current = 0 }, 600)
    }
    window.addEventListener('touchend', onTouchEnd)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('touchend', onTouchEnd)
      clearTimeout(tapTimer.current)
    }
  }, [openConsole])
}
