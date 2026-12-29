import { useAioha } from '@aioha/react-ui'
import AsciiArt from '../animations/magi_ascii/AsciiArt.jsx'
import { useLogin } from '../common/LoginProvider.jsx'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import Button from '../ui/Button.jsx'
import News from './News.jsx'

export default function StepConnect({ setStep }) {
  const { user } = useAioha()
  const { openLogin } = useLogin()

  return (
    <TerminalWindow title="Welcome to the ŌKINOKO TERMINAL">
      <div className="welcome">
        <div className="welcome__intro">
          <AsciiArt />
          <p>
            Games, lotteries, escrows and tokens on the{' '}
            <a href="https://magiprotocol.com" target="_blank" rel="noreferrer">Magi blockchain</a>.
          </p>
          <div className="welcome__actions">
            {user ? (
              <>
                <Button onClick={openLogin}>@{user.replace(/^hive:/, '')}</Button>
                <Button variant="primary" onClick={() => setStep(1)}>Enter &gt;</Button>
              </>
            ) : (
              <>
                <Button onClick={() => setStep(1)}>Look around</Button>
                <Button variant="primary" onClick={openLogin}>Connect wallet</Button>
              </>
            )}
          </div>
        </div>
        <News />
      </div>
    </TerminalWindow>
  )
}
