import { useEffect, useRef, useState } from 'preact/hooks'
import { KeyTypes } from '@aioha/aioha'
import { useAioha } from '@aioha/react-ui'
import { useClient } from '@urql/preact'
import { copyText } from '../../hooks/useDeepLink.js'
import { explainError } from '../../lib/call/errors.js'
import useContractCall from '../../lib/call/useContractCall.js'
import { COMMANDS } from '../../lib/cli/commands.js'
import { complete, splitCommand, suggest, UsageError } from '../../lib/cli/parse.js'
import { confirmDialog } from '../../lib/dialog.js'
import { useNavigation } from '../../lib/navigationContext.js'
import { useLogin } from '../common/LoginProvider.jsx'
import { useAccountBalances } from './providers/AccountBalanceProvider.jsx'
import { useNetworkType } from './providers/NetworkTypeProvider.jsx'

const MAX_LINES = 300
const NAMES = COMMANDS.map(({ name }) => name)

/** Kept outside, so that output and history survive closing the popup on phones. */
const session = { lines: [], history: [] }

/** isBar: the row above the status line, whose output opens upwards while it is used. */
export default function CommandLine({ isBar = false }) {
  const { aioha, user } = useAioha()
  const client = useClient()
  const nav = useNavigation()
  const { openLogin } = useLogin()
  const { networkConfig } = useNetworkType()
  const { refresh } = useAccountBalances()
  const sendCall = useContractCall()

  const [lines, setLines] = useState(session.lines)
  const [text, setText] = useState('')
  const [isOpen, setIsOpen] = useState(!isBar)
  const [isBusy, setIsBusy] = useState(false)
  const historyIndex = useRef(null)
  const inputRef = useRef(null)
  const outputRef = useRef(null)
  const rootRef = useRef(null)

  const print = (line, tone) =>
    setLines((prev) => {
      session.lines = [...prev, typeof line === 'object' ? line : { text: line, tone }].slice(-MAX_LINES)
      return session.lines
    })

  const clear = () => {
    session.lines = []
    setLines([])
  }

  useEffect(() => {
    outputRef.current?.scrollTo(0, outputRef.current.scrollHeight)
  }, [lines, isOpen])

  // "/" starts a command from anywhere, a click elsewhere closes the output.
  useEffect(() => {
    if (!isBar) {
      inputRef.current?.focus()
      return undefined
    }
    const onKeyDown = (event) => {
      if (event.key !== '/' || event.target.closest?.('input, textarea, [contenteditable]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [isBar])

  const report = ({ success, txId, error }) =>
    success ? print(`Sent: ${txId}. The result appears under TX.`, 'ok') : print(error, 'err')

  const context = {
    print,
    clear,
    user,
    address: user ? `hive:${user}` : null,
    nav,
    login: openLogin,
    network: networkConfig,
    copy: copyText,
    confirm: confirmDialog,
    funds: () => refresh({ force: true }),
    load: async (query, variables = {}) => {
      const { data, error } = await client.query(query, variables, { requestPolicy: 'network-only' }).toPromise()
      if (error || !data) throw error ?? new Error('failed to fetch')
      return data
    },
    sendCall: async (call) => {
      report(await sendCall(call, {
        onLog: (line) => print(line, 'dim'),
        onStatus: (status, output) =>
          status === 'success' ? print(`Done${output ? `: ${output}` : ''}`, 'ok') : print(explainError(output), 'err'),
      }))
    },
    broadcast: async (ops) => {
      print('Waiting for your signature', 'dim')
      const { success, result, error } = await aioha.signAndBroadcastTx(ops, KeyTypes.Active)
      report({ success, txId: result, error: explainError(error) })
      if (success) refresh({ force: true })
    },
  }

  const run = async (line) => {
    const [name, ...words] = splitCommand(line)
    if (!name) return
    session.history = [...session.history.filter((old) => old !== line), line]
    historyIndex.current = null
    setText('')
    setIsOpen(true)
    print(`> ${line}`, 'dim')

    const command = COMMANDS.find((candidate) => candidate.name === name.toLowerCase())
    if (!command) {
      const guess = suggest(name, NAMES)
      print(guess
        ? { text: `"${name}" is not a command. Did you mean ${guess}?`, tone: 'err', command: [guess, ...words].join(' ') }
        : { text: `"${name}" is not a command. Type help to see them all.`, tone: 'err', command: 'help' })
      return
    }

    setIsBusy(true)
    try {
      await command.run(words, context)
    } catch (error) {
      if (error instanceof UsageError) {
        print(error.message, 'err')
        print(`Usage: ${command.usage}`, 'dim')
      } else {
        print(explainError(error), 'err')
      }
    }
    setIsBusy(false)
  }

  const browseHistory = (step) => {
    const { history } = session
    const next = (historyIndex.current ?? history.length) + step
    if (next < 0 || next > history.length) return
    historyIndex.current = next
    setText(history[next] ?? '')
  }

  const onKeyDown = (event) => {
    const keys = {
      Enter: () => !isBusy && run(text),
      ArrowUp: () => browseHistory(-1),
      ArrowDown: () => browseHistory(1),
      Tab: () => {
        const matches = complete(text, NAMES)
        if (matches.length === 1) setText(`${matches[0]} `)
        else if (matches.length) print(matches.join('  '), 'dim')
      },
      Escape: () => {
        setIsOpen(false)
        inputRef.current.blur()
      },
    }
    const action = keys[event.key]
    // An empty Tab moves on, an Escape in the popup closes it.
    if (!action || (event.key === 'Tab' && !text) || (event.key === 'Escape' && !isBar)) return
    event.preventDefault()
    event.stopPropagation()
    action()
  }

  // A finished command waits for Enter, so that a click never spends money.
  const pick = (command) => {
    setText(command)
    inputRef.current.focus()
  }

  return (
    <div className={`cli ${isBar ? 'cli--bar' : ''}`} ref={rootRef}>
      {isOpen && (lines.length > 0 || !isBar) && (
        <div className="cli__output" ref={outputRef} role="log">
          {lines.length === 0 && <div className="dim">Type help and press Enter.</div>}
          {lines.map(({ text: line, tone = '', command }, index) =>
            command
              ? <button key={index} type="button" className={`cli__line ${tone}`} title={command} onClick={() => pick(command)}>{line}</button>
              : <div key={index} className={`cli__line ${tone}`}>{line}</div>,
          )}
        </div>
      )}
      <label className="cli__prompt">
        <span aria-hidden="true">&gt;</span>
        <input
          ref={inputRef}
          type="text"
          aria-label="Command line"
          placeholder={isBar ? 'Type a command, e.g. help, games or join 42' : 'help'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          onInput={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setIsOpen(true)}
        />
        {isBusy && <span className="dim">...</span>}
      </label>
    </div>
  )
}
