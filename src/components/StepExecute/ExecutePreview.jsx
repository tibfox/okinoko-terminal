import { useEffect, useRef, useState } from 'preact/hooks'
import Button from '../ui/Button.jsx'

const LINE_TONE = { '⬢': 'ok', '✘': 'err' }
const NEAR_BOTTOM_PX = 60

export default function ExecutePreview({ jsonPreview, logs }) {
  const logRef = useRef(null)
  const [isPinned, setIsPinned] = useState(true)

  const scrollToEnd = () => {
    const node = logRef.current
    if (node) node.scrollTop = node.scrollHeight
  }

  const handleScroll = () => {
    const node = logRef.current
    setIsPinned(node.scrollHeight - node.scrollTop - node.clientHeight <= NEAR_BOTTOM_PX)
  }

  // Follow new lines unless the user scrolled up to read.
  useEffect(() => {
    if (isPinned) scrollToEnd()
  }, [logs, isPinned])

  return (
    <div className="console-stack">
      <section className="panel">
        <h2 className="panel__header">Payload preview</h2>
        <div className="panel__body console console--payload">{jsonPreview}</div>
      </section>
      <section className="panel panel--fill">
        <h2 className="panel__header">
          Console output
          {!isPinned && <Button small variant="quiet" onClick={scrollToEnd}>Newest</Button>}
        </h2>
        <div className="panel__body console" ref={logRef} onScroll={handleScroll} role="log">
          {logs.map((line, i) => (
            <div key={i} className={LINE_TONE[line[0]]}>{line}</div>
          ))}
          <div className="console__prompt" aria-hidden="true">&gt; <span className="cursor" /></div>
        </div>
      </section>
    </div>
  )
}
