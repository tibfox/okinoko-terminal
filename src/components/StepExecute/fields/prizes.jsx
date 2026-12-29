/** Fields that only the prize contract has. */
import { useState } from 'preact/hooks'
import { findParam, readParam, toAddress } from '../../../lib/call/fields.js'
import { assetShares } from '../../../lib/call/formats.js'
import WinnerPrizesInput from '../../common/WinnerPrizesInput.jsx'
import WinnerSharesInput from '../../common/WinnerSharesInput.jsx'
import ListInput from '../../ui/ListInput.jsx'
import { ModeSwitch } from '../../ui/Switch.jsx'
import TextField from '../../ui/TextField.jsx'

const parseAccounts = (text) => String(text ?? '').split(/[;,\s]+/).filter(Boolean).map(toAddress)

export function ParticipantsField({ label, value, onChange }) {
  const [isList, setIsList] = useState(false)
  const accounts = parseAccounts(value)
  return (
    <div className="col gap-2">
      <div className="flex between wrap">
        <span>{label}</span>
        <ModeSwitch off="Paste" on="List" checked={isList} onChange={setIsList} />
      </div>
      {isList ? (
        <ListInput
          items={accounts}
          onChange={(next) => onChange(next.join(';'))}
          placeholder="hive:username"
          emptyMessage="No participants yet."
          normalizeItem={toAddress}
        />
      ) : (
        <TextField
          multiline
          rows={4}
          placeholder="alice, bob, charlie"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onChange(accounts.join(';'))}
        />
      )}
      {accounts.length > 0 && <span className="dim">{accounts.length} participant{accounts.length === 1 ? '' : 's'}</span>}
    </div>
  )
}

export function AssetSharesField({ fn, params, label, value, onChange }) {
  return (
    <div className="col gap-2">
      <span>{label}</span>
      <WinnerSharesInput
        assetGroups={assetShares.parse(value)}
        onChange={(groups) => onChange(assetShares.format(groups))}
        winnerCount={parseInt(readParam(params, findParam(fn, 'winnerCount')), 10) || 0}
      />
      <span className="dim">Leave this empty to split everything equally.</span>
    </div>
  )
}

export function WinnersField({ label, value, onChange }) {
  return (
    <div className="col gap-2">
      <span>{label}</span>
      <WinnerPrizesInput winners={Array.isArray(value) ? value : []} onChange={onChange} />
      <span className="dim">An asset is either split in percent or paid in fixed amounts, for all winners alike.</span>
    </div>
  )
}
