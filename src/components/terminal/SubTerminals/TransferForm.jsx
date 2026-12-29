import { useState } from 'preact/hooks'
import { notify } from '../../../lib/dialog.js'
import useBroadcast from '../../../lib/useBroadcast.js'
import Button from '../../ui/Button.jsx'
import Dropdown from '../../ui/Dropdown.jsx'
import Notice from '../../ui/Notice.jsx'
import TextField from '../../ui/TextField.jsx'
import { useAssetSymbols } from '../providers/NetworkTypeProvider.jsx'
import { AmountField, useAmount } from './WalletAmount.jsx'

/**
 * Shared by deposit and withdraw: amount, asset, optional receiver.
 * buildOps({ amount, asset, receiver }) returns the Hive operations to sign.
 */
export default function TransferForm({ aioha, account, intro, kind, buildOps, onClose }) {
  const { HIVE, HBD } = useAssetSymbols()
  const field = useAmount()
  const [asset, setAsset] = useState(HIVE)
  const [receiver, setReceiver] = useState('')
  const { broadcast, busy, error, needsApproval } = useBroadcast(aioha)

  const send = () => {
    const to = receiver.trim().toLowerCase() || account
    broadcast(buildOps({ amount: field.amount, asset, receiver: to }), (txId) => {
      onClose()
      notify(
        `Transaction ID: ${txId}\n\nYour ${kind} is being processed by the Magi network now. ` +
          'Please wait a moment and refresh your balance in the account window.',
        { title: `${kind} sent` },
      )
    })
  }

  return (
    <div className="form">
      <p>{intro}</p>
      <div className="flex gap-2">
        <AmountField field={field} className="grow" />
        <Dropdown
          compact
          options={[HIVE, HBD].map((symbol) => ({ value: symbol, label: symbol }))}
          value={asset}
          onChange={setAsset}
        />
      </div>
      <TextField
        label="Receiver (optional)"
        placeholder={account}
        value={receiver}
        onChange={(event) => setReceiver(event.target.value.replace(/@/g, ''))}
      />
      {error && <Notice>{error}</Notice>}
      {needsApproval && <Notice tone="warn">Please accept the transaction in HiveAuth.</Notice>}
      <Button variant="primary" block onClick={send} disabled={!field.amount || busy}>
        {busy ? 'Processing...' : 'Send'}
      </Button>
    </div>
  )
}
