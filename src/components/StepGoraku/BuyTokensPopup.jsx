import { useState } from 'preact/hooks'
import Button from '../ui/Button.jsx'
import FormField from '../ui/FormField.jsx'
import TextField from '../ui/TextField.jsx'
import { notify } from '../../lib/dialog.js'
import BroadcastStatus from './BroadcastStatus.jsx'
import { paramConfig, useGorakuAction } from './gorakuActions.js'

const amountConfig = paramConfig('buy_tokens', 'amount')

export default function BuyTokensPopup({ onClose, aioha, user, currentTokens, hiveBalance = 0 }) {
  const [amount, setAmount] = useState('')
  const { call, busy, error, needsApproval } = useGorakuAction(aioha, user)

  const affordable = Math.floor(hiveBalance)
  const tokens = parseInt(amount, 10)
  const tooMany = tokens > affordable
  const valid = tokens >= (amountConfig.min ?? 1) && !tooMany

  const buy = () =>
    call('buy_tokens', { amount: tokens }, (txId) => {
      onClose()
      notify(`Transaction ID: ${txId}`, { title: 'Tokens purchased' })
    })

  return (
    <div className="form">
      <table className="kv">
        <tbody>
          <tr>
            <th scope="row">Your tokens</th>
            <td>{currentTokens}</td>
          </tr>
        </tbody>
      </table>
      <FormField
        label={amountConfig.name || 'Token Amount'}
        mandatory={amountConfig.mandatory !== false}
        hintText={amountConfig.hintText}
        helperText={`Available: ${hiveBalance.toFixed(3)} HIVE (max ${affordable} tokens)`}
        helperTone={tooMany ? 'err' : 'dim'}
      >
        {({ labelText }) => (
          <TextField
            label={labelText}
            inputMode="numeric"
            placeholder="0"
            value={amount}
            invalid={tooMany}
            onInput={(event) => setAmount(event.target.value.replace(/\D/g, ''))}
          />
        )}
      </FormField>
      <Button variant="primary" block onClick={buy} disabled={!valid || busy}>
        {busy ? 'Processing...' : 'Buy'}
      </Button>
      <BroadcastStatus error={error} needsApproval={needsApproval} />
    </div>
  )
}
