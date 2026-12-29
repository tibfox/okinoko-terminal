import { useEffect, useMemo, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import contractsCfg from '../../data/contracts'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import useExecuteHandler from '../../lib/useExecuteHandler.js'
import { useLogin } from '../common/LoginProvider.jsx'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import ActionBar from '../ui/ActionBar.jsx'
import Button from '../ui/Button.jsx'
import SplitView from '../ui/SplitView.jsx'
import ExecuteForm from './ExecuteForm.jsx'
import ExecutePreview from './ExecutePreview.jsx'
import useLotteryTicket from './useLotteryTicket.js'

const defaultsOf = (fn) =>
  Object.fromEntries((fn?.parameters ?? []).filter((p) => p.default !== undefined).map((p) => [p.name, p.default]))

export default function StepExecute({ contractId, fnName, params, setParams, setStep }) {
  const { user } = useAioha()
  const isMobile = useDeviceBreakpoint()
  const { openLogin } = useLogin()
  const [activePage, setActivePage] = useState('form')

  const contract = useMemo(() => contractsCfg.contracts.find((c) => c.vscId === contractId), [contractId])
  const fn = useMemo(() => contract?.functions?.find((f) => f.name === fnName), [contract, fnName])

  useEffect(() => setParams((prev) => ({ ...defaultsOf(fn), ...prev })), [fn])

  const ticket = useLotteryTicket(fn, params)
  const { logs, pending, preview, issues, isReady, handleSend, clearPendingTransaction } = useExecuteHandler({
    contract, fn, params, ticketPrice: ticket?.price,
  })

  // A call cannot be prepared or sent without a wallet: ask for one, and go
  // back to the contracts when the user declines.
  useEffect(() => {
    if (user) return
    openLogin({
      onCancel: () => {
        clearPendingTransaction()
        setStep(1)
      },
    })
  }, [user])

  const send = async () => {
    if (isMobile && activePage !== 'preview') setActivePage('preview')
    // Emptied, so that the same call is not sent twice by accident.
    if (await handleSend()) setParams(defaultsOf(fn))
  }

  return (
    <TerminalWindow title={fn?.friendlyName || 'Execute function'}>
      <SplitView
        cookie="stepExecuteDivider"
        tabs={[
          { id: 'form', label: 'Input' },
          { id: 'preview', label: 'Preview & Logs' },
        ]}
        activeTab={activePage}
        onTabChange={setActivePage}
        left={
          <ExecuteForm
            user={user}
            contract={contract}
            fn={fn}
            params={params}
            setParams={setParams}
            pending={pending}
            issues={issues}
            ticket={ticket}
            onSend={send}
          />
        }
        right={<ExecutePreview preview={preview} logs={logs} />}
      />
      <ActionBar>
        <Button onClick={() => setStep(1)}>{fn?.wizardEnabled ? 'Close' : '< Back'}</Button>
        {/* A wizard sends from its last page. */}
        {!fn?.wizardEnabled && (
          <Button variant="primary" onClick={send} disabled={!isReady || pending}>
            {pending ? 'Sending...' : 'Send >'}
          </Button>
        )}
      </ActionBar>
    </TerminalWindow>
  )
}
