import { useEffect, useState } from 'preact/hooks'
import GamblingInfoIcon from '../common/GamblingInfoIcon.jsx'
import TopUpNote from '../common/TopUpNote.jsx'
import { useAccountBalances } from '../terminal/providers/AccountBalanceProvider.jsx'
import { useAssetSymbols } from '../terminal/providers/NetworkTypeProvider.jsx'
import Notice from '../ui/Notice.jsx'
import Switch from '../ui/Switch.jsx'

const toAmount = (value) => {
  const amount = parseFloat(value ?? 0)
  return Number.isFinite(amount) ? amount : 0
}

export default function GameJoin({ game, setParams, onBalanceCheck }) {
  const symbols = useAssetSymbols()
  const { spendable } = useAccountBalances()
  const [paysFirstMove, setPaysFirstMove] = useState(false)

  const isHbd = (game?.asset || 'HIVE').toUpperCase() === 'HBD'
  const asset = isHbd ? symbols.HBD : symbols.HIVE
  const available = isHbd ? spendable.hbd : spendable.hive
  const bet = toAmount(game?.bet)
  const firstMovePrice = toAmount(game?.firstMovePurchase)
  const total = bet + (paysFirstMove ? firstMovePrice : 0)
  const isInsufficient = total > available

  const toggleFirstMove = (value) => {
    setPaysFirstMove(value)
    setParams((prev) => ({ ...prev, __gameFmpEnabled: value }))
  }

  // Never carry the first-move choice over to another game.
  useEffect(() => toggleFirstMove(false), [game])

  useEffect(() => onBalanceCheck?.(isInsufficient), [isInsufficient, onBalanceCheck])

  const money = (amount) => `${amount.toFixed(3)} ${asset}`

  return (
    <div className="col gap-3">
      <h2 className="heading">{game?.name || `Game #${game?.id}`}</h2>
      <table className="kv">
        <tbody>
          <tr>
            <th scope="row">Creator</th>
            <td>{game?.creator?.replace(/^hive:/, '')}</td>
          </tr>
          <tr>
            <th scope="row">Bet <GamblingInfoIcon context="game" /></th>
            <td>{money(bet)}</td>
          </tr>
          {paysFirstMove && (
            <tr>
              <th scope="row">+ First move</th>
              <td>{money(firstMovePrice)}</td>
            </tr>
          )}
          <tr className="kv__total">
            <th scope="row">Total to join</th>
            <td>{money(total)}</td>
          </tr>
          <tr>
            <th scope="row">You can win</th>
            <td className="accent">{money(bet * 2)}</td>
          </tr>
        </tbody>
      </table>
      {isInsufficient && <Notice>Insufficient balance: you have {money(available)} on Magi and Hive.</Notice>}
      {!isInsufficient && <TopUpNote amount={total} asset={isHbd ? 'hbd' : 'hive'} />}
      {firstMovePrice > 0 && (
        <div className="line p-3 col gap-2">
          <p className="m-0">
            The creator sells the first move for <b>{money(firstMovePrice)}</b>. Pay it and you open the game.
          </p>
          <Switch name="Buy the first move" checked={paysFirstMove} onChange={toggleFirstMove} />
        </div>
      )}
    </div>
  )
}
