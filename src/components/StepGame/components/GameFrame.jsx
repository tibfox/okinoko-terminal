import Button from '../../ui/Button.jsx'
import { claimTimeout, resignGame, TIMEOUT_DAYS } from '../gameActions.js'

const handle = (account) => account?.replace(/^hive:/, '') || 'opponent'

/** Status line, phone actions and stage around a board. */
export default function GameFrame({
  game,
  record,
  hasOpponent,
  isMyTurn,
  nextPlayer,
  isMobile,
  onResign,
  onTimeout,
  prompt,
  children,
}) {
  const { ending, hasPendingTx, idleDays } = record

  const status = (() => {
    if (ending) return null
    if (!hasOpponent) return { text: 'Waiting for another player to join...' }
    if (hasPendingTx) return { text: 'Processing your move...', busy: true }
    if (isMyTurn) return { text: 'Your turn', mine: true }
    return { text: `Waiting for ${handle(nextPlayer)}` }
  })()

  return (
    <div className="game">
      {ending && <div className={`game__ending game__ending--${ending.tone}`} role="status">{ending.text}</div>}
      {status && (
        <div className={`game__status ${status.mine ? 'game__status--mine' : ''}`} role="status">
          &gt; {status.text} {(status.busy || status.mine) && <span className="cursor" />}
        </div>
      )}
      {isMobile && !ending && (
        <div className="flex gap-2">
          <Button small className="grow" onClick={() => resignGame(game, hasOpponent, onResign)}>
            {hasOpponent ? 'Resign' : 'Cancel game'}
          </Button>
          {hasOpponent && (
            <Button
              small
              className="grow"
              disabled={isMyTurn || idleDays < TIMEOUT_DAYS}
              onClick={() => claimTimeout(game, onTimeout)}
            >
              Claim timeout
            </Button>
          )}
        </div>
      )}
      {prompt}
      <div className="game__stage">{children}</div>
    </div>
  )
}
