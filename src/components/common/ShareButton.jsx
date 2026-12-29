import { useContext, useState } from 'preact/hooks'
import { copyText, generateDeepLinkUrl } from '../../hooks/useDeepLink.js'
import { PopupContext } from '../../popup/context.js'
import Button from '../ui/Button.jsx'

const FEEDBACK_MS = 2000

const DEFAULT_TEXT = {
  game: 'I challenge you! Join my game on the Ōkinoko Terminal:',
  lottery: 'Feeling lucky? Get your tickets on the Ōkinoko Terminal:',
  dao: 'Have a look at this DAO on the Ōkinoko Terminal:',
  proposal: 'Your vote counts! Have a look at this proposal:',
}

const query = (params) => new URLSearchParams(params).toString()

/** Opens the ways to share a game, lottery, DAO or proposal. */
export default function ShareButton({ type, id, text = DEFAULT_TEXT[type], label = 'Share', variant }) {
  const { openPopup } = useContext(PopupContext)

  const open = (event) => {
    event.stopPropagation()
    openPopup({ title: label, width: '420px', body: () => <ShareOptions url={generateDeepLinkUrl(type, id)} text={text} /> })
  }

  return <Button small variant={variant} onClick={open}>{label}</Button>
}

function ShareOptions({ url, text }) {
  const [copied, setCopied] = useState(null)

  const copy = async (what, value) => {
    if (!(await copyText(value))) return
    setCopied(what)
    setTimeout(() => setCopied(null), FEEDBACK_MS)
  }

  // Hive frontends cannot be handed a text, so it goes to the clipboard.
  const shareOnHive = async () => {
    await copy('hive', `${text}\n\n${url}`)
    window.open('https://peakd.com/publish', '_blank', 'noopener')
  }

  const openWindow = (address) => () => window.open(address, '_blank', 'noopener')

  return (
    <div className="form">
      <p className="m-0">{text}</p>
      <p className="m-0 accent break">{url}</p>
      <Button variant="primary" block onClick={() => copy('link', url)}>{copied === 'link' ? 'Copied!' : 'Copy link'}</Button>
      <div className="share-grid">
        <Button onClick={shareOnHive}>{copied === 'hive' ? 'Text copied!' : 'Hive'}</Button>
        <Button onClick={openWindow(`https://x.com/intent/tweet?${query({ text, url })}`)}>X</Button>
        <Button onClick={openWindow(`https://t.me/share/url?${query({ url, text })}`)}>Telegram</Button>
        <Button onClick={() => copy('discord', `${text} ${url}`)}>{copied === 'discord' ? 'Text copied!' : 'Discord'}</Button>
        {navigator.share && <Button onClick={() => navigator.share({ text, url }).catch(() => {})}>More...</Button>}
      </div>
      <p className="m-0 dim small">For Hive and Discord the text is copied, just paste it.</p>
    </div>
  )
}
