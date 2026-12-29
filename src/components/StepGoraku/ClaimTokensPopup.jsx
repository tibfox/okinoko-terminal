import { useEffect, useRef, useState } from 'preact/hooks'
import Button from '../ui/Button.jsx'
import BroadcastStatus from './BroadcastStatus.jsx'
import { useGorakuAction } from './gorakuActions.js'

const SPIN_MS = 2000

const rollDie = () => Math.floor(Math.random() * 6) + 1

// 5x5 faces, 1 = dot
const DICE_FACES = {
  1: [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  2: [
    [1, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1],
  ],
  3: [
    [1, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1],
  ],
  4: [
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
  ],
  5: [
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
  ],
  6: [
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
  ],
}

function PixelDice({ value, isSpinning }) {
  const [displayValue, setDisplayValue] = useState(value || 1)
  const spinIntervalRef = useRef(null)

  useEffect(() => {
    if (isSpinning) {
      // Rapidly change dice face while spinning
      spinIntervalRef.current = setInterval(() => {
        setDisplayValue(rollDie())
      }, 100)
    } else {
      if (spinIntervalRef.current) {
        clearInterval(spinIntervalRef.current)
        spinIntervalRef.current = null
      }
      if (value) {
        setDisplayValue(value)
      }
    }

    return () => {
      if (spinIntervalRef.current) {
        clearInterval(spinIntervalRef.current)
      }
    }
  }, [isSpinning, value])

  return (
    <div className={`dice ${isSpinning ? 'dice--rolling' : ''}`} role="img" aria-label={`Die showing ${displayValue}`}>
      {DICE_FACES[displayValue].flat().map((dot, idx) => (
        <span key={idx} className={dot ? 'dice__dot' : undefined} />
      ))}
    </div>
  )
}

export default function ClaimTokensPopup({ onClose, aioha, user }) {
  const [isSpinning, setIsSpinning] = useState(false)
  const [result, setResult] = useState(null)
  const timer = useRef(null)
  const { call, busy, error, needsApproval } = useGorakuAction(aioha, user)

  useEffect(() => () => clearTimeout(timer.current), [])

  const claim = () =>
    call('claim_tokens', {}, () => {
      setIsSpinning(true)
      timer.current = setTimeout(() => {
        setIsSpinning(false)
        setResult(rollDie())
      }, SPIN_MS)
    })

  return (
    <div className="form items-center">
      <p>{result === null ? 'Roll the dice to claim your tokens!' : `You rolled a ${result}! Tokens claimed.`}</p>
      <PixelDice value={result || 1} isSpinning={isSpinning} />
      {result === null ? (
        <Button variant="primary" block onClick={claim} disabled={busy || isSpinning}>
          {isSpinning ? 'Rolling...' : busy ? 'Processing...' : 'Roll Dice'}
        </Button>
      ) : (
        <Button block onClick={onClose}>Close</Button>
      )}
      <BroadcastStatus error={error} needsApproval={needsApproval} />
    </div>
  )
}
