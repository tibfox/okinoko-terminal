/** Fields that only lotteries have. */
import { useState } from 'preact/hooks'
import { findParam, isBlank, readParam, toNumber } from '../../../lib/call/fields.js'
import { lotteryMeta, winnerShares } from '../../../lib/call/formats.js'
import TextField from '../../ui/TextField.jsx'
import EntryList from './EntryList.jsx'
import { TextParam } from './basic.jsx'

export function WinnerSharesField({ label, value, onChange }) {
  const shares = winnerShares.parse(value)
  const total = shares.reduce((sum, share) => sum + share, 0)
  return (
    <div className="col gap-2">
      <span>{label}</span>
      <EntryList
        entries={shares.map((share) => ({ share: String(share) }))}
        onChange={(entries) => onChange(winnerShares.format(entries.map(({ share }) => Number(share))))}
        emptyEntry={{ share: '' }}
        emptyMessage="No winners yet. Add one share per winner, for example 60, 30 and 10."
        accept={({ share }) => (parseInt(share, 10) > 0 ? { share: String(parseInt(share, 10)) } : null)}
        addLabel="Add winner"
        renderEntry={({ share }) => `${share}%`}
        renderEditor={({ share }, update) => (
          <TextField
            label="Share in %"
            inputMode="numeric"
            className="grow"
            value={share}
            onInput={(e) => update({ share: e.target.value.replace(/\D/g, '') })}
          />
        )}
      />
      <span className={total === 100 ? 'ok' : 'dim'}>
        Total: {total}%{total < 100 && `, ${100 - total}% left`}{total > 100 && `, ${total - 100}% too much`}
      </span>
    </div>
  )
}

export function LotteryMetaField({ fn, params, value, onChange }) {
  // Typing "#" is swallowed by the format, everything else is kept as typed.
  const [fields, setFields] = useState(() => lotteryMeta.parse(value))
  const hasDonation =
    Boolean(fields.donationUrl) ||
    (!isBlank(readParam(params, findParam(fn, 'donationAccount'))) &&
      toNumber(readParam(params, findParam(fn, 'donationPercent'))) > 0)

  const update = (change) => {
    const next = lotteryMeta.parse(lotteryMeta.format({ ...fields, ...change }))
    setFields(next)
    onChange(Object.values(next).some(Boolean) ? lotteryMeta.format(next) : '')
  }

  return (
    <div className="col gap-3">
      <TextParam label="Lottery post URL" placeholder="https://example.com" value={fields.postUrl} onChange={(postUrl) => update({ postUrl })} />
      {hasDonation && (
        <TextParam label="Donation post URL" placeholder="https://example.com" value={fields.donationUrl} onChange={(donationUrl) => update({ donationUrl })} />
      )}
      <TextParam label="Description" placeholder="Optional details" value={fields.description} onChange={(description) => update({ description })} />
    </div>
  )
}
