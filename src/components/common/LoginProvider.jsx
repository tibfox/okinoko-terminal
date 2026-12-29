import { createContext } from 'preact'
import { useCallback, useContext, useMemo, useRef, useState } from 'preact/hooks'
import { AiohaModal } from '@aioha/react-ui'
import { KeyTypes } from '@aioha/aioha'
import { playBeep } from '../../lib/beep.js'

const LoginContext = createContext({ openLogin: () => {} })

/**
 * The wallet dialog, once for the whole app.
 *
 * openLogin({ onCancel }) - onCancel runs when it is closed without logging in.
 *
 * Tries the posting key first and falls back to the active key when the wallet
 * says the posting key does not belong to the account.
 */
export function LoginProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false)
  const [keyType, setKeyType] = useState(KeyTypes.Posting)
  const onCancelRef = useRef(null)

  const openLogin = useCallback((options) => {
    onCancelRef.current = options?.onCancel ?? null
    setKeyType(KeyTypes.Posting)
    setIsOpen(true)
  }, [])

  const handleLogin = (result) => {
    if (result?.success && result?.username) {
      playBeep(880, 100, 'triangle')
      onCancelRef.current = null
      setIsOpen(false)
      return
    }
    const error = result?.error || ''
    if (keyType === KeyTypes.Posting && (error.includes('not associated') || error.includes('5901'))) {
      setKeyType(KeyTypes.Active)
    }
  }

  const handleClose = () => {
    const onCancel = onCancelRef.current
    onCancelRef.current = null
    setIsOpen(false)
    onCancel?.()
  }

  const context = useMemo(() => ({ openLogin }), [openLogin])

  return (
    <LoginContext.Provider value={context}>
      {children}
      {isOpen && (
        <div className="login-modal">
          <AiohaModal
            displayed
            loginOptions={{ msg: 'Login', keyType, metamask: { validateUser: true } }}
            arrangement="grid"
            onLogin={handleLogin}
            onClose={handleClose}
          />
        </div>
      )}
    </LoginContext.Provider>
  )
}

export const useLogin = () => useContext(LoginContext)
