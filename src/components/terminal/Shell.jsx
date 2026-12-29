import { useRef } from 'preact/hooks'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { useDebugConsole } from '../DebugConsole.jsx'
import BackgroundEffect from '../backgrounds/BackgroundEffect.jsx'
import CommandLine from './CommandLine.jsx'
import { DesktopAreaContext, useElementSize } from './desktopArea.js'
import { DesktopStatusLine, MobileStatusLine } from './StatusLine.jsx'
import TerminalWindow from './TerminalWindow.jsx'
import TopBar from './TopBar.jsx'
import AccountDataPanel from './SubTerminals/AccountDataPanel.jsx'
import MonitorPanel from './SubTerminals/MonitorPanel.jsx'
import TransactionList from './components/TransactionList.jsx'
import { WindowProvider } from './providers/WindowProvider.jsx'

const Link = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
)

/** The monitor housing: bezel, screen, top bar, desktop, status line. */
export default function Shell({ children }) {
  useDebugConsole()
  const isMobile = useDeviceBreakpoint()

  if (isMobile) {
    return (
      <div className="bezel">
        <div className="screen">
          <TopBar isMobile />
          <main className="desktop desktop--mobile">{children}</main>
          <MobileStatusLine />
        </div>
      </div>
    )
  }

  return (
    <WindowProvider>
      <div className="bezel">
        <div className="screen">
          <BackgroundEffect />
          <TopBar />
          <Desktop>
            {children}
            <TerminalWindow windowId="aux-monitor" title="Chain Monitor"><MonitorPanel /></TerminalWindow>
            <TerminalWindow windowId="account-data" title="Account"><AccountDataPanel /></TerminalWindow>
            <TerminalWindow windowId="tx-monitor" title="Transactions"><TransactionList /></TerminalWindow>
          </Desktop>
          <CommandLine isBar />
          <DesktopStatusLine />
        </div>
        <div className="bezel__foot">
          <span>ŌKINOKO MODEL 7 - MAGI UPLINK</span>
          <span>
            CREATED BY <Link href="https://ecency.com/@tibfox">@TIBFOX</Link> - POWERED BY{' '}
            <Link href="https://magiprotocol.com">MAGI</Link> AND <Link href="https://hive.io">HIVE</Link>
          </span>
          <span className="bezel__power">PWR</span>
        </div>
      </div>
    </WindowProvider>
  )
}

function Desktop({ children }) {
  const ref = useRef(null)
  const size = useElementSize(ref)
  return (
    <main className="desktop" ref={ref}>
      {size && <DesktopAreaContext.Provider value={size}>{children}</DesktopAreaContext.Provider>}
    </main>
  )
}
