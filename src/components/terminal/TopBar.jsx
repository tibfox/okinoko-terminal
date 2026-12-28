import { useEffect, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { useAccountBalances } from './providers/AccountBalanceProvider.jsx'
import { useChainHead } from './providers/ChainHeadProvider.jsx'
import { useNetworkType } from './providers/NetworkTypeProvider.jsx'
import { useLogin } from '../common/LoginProvider.jsx'

const clock = () => new Date().toLocaleTimeString('en-GB')

function Clock() {
  const [time, setTime] = useState(clock)
  useEffect(() => {
    const id = setInterval(() => setTime(clock()), 1000)
    return () => clearInterval(id)
  }, [])
  return <span className="topbar__clock">{time}</span>
}

export default function TopBar({ isMobile }) {
  const { user } = useAioha()
  const { openLogin } = useLogin()
  const { rc } = useAccountBalances()
  const { height } = useChainHead()
  const { isTestNet } = useNetworkType()

  const rcPercent = rc?.max_rcs ? Math.round(Math.min(1, rc.amount / rc.max_rcs) * 100) : null

  return (
    <header className={`topbar ${isTestNet ? 'topbar--testnet' : ''}`}>
      <span className="topbar__brand">ŌKINOKO{isMobile ? '' : ' TERMINAL'}</span>
      {(!isMobile || isTestNet) && <span>{isMobile ? 'TESTNET' : `NET: ${isTestNet ? 'TESTNET' : 'MAINNET'}`}</span>}
      {!isMobile && <span>BLK: {height ?? '--------'}</span>}
      {rcPercent !== null && <span title="Resource credits">RC: {rcPercent}%</span>}
      <span className="topbar__spacer" />
      <button type="button" className="topbar__user" onClick={openLogin} title={user ? 'Change wallet' : 'Connect wallet'}>
        {user ? `${isMobile ? '' : 'USER: '}@${user.replace(/^hive:/, '')}` : 'CONNECT WALLET'}
      </button>
      {!isMobile && <Clock />}
    </header>
  )
}
