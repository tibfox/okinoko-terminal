import { useState } from 'preact/hooks'
import { copyDeepLinkToClipboard } from '../../hooks/useDeepLink.js'
import Button from '../ui/Button.jsx'

const FEEDBACK_MS = 2000

/** Copies a link that opens this game, DAO, proposal or lottery directly. */
export default function CopyUrlButton({ type, id, label = 'Share', style }) {
  const [copied, setCopied] = useState(false)

  const copy = async (event) => {
    event.stopPropagation()
    if (!(await copyDeepLinkToClipboard(type, id))) return
    setCopied(true)
    setTimeout(() => setCopied(false), FEEDBACK_MS)
  }

  return (
    <Button small style={style} title="Copy shareable link" onClick={copy}>
      {copied ? 'Copied!' : label}
    </Button>
  )
}
