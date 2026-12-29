import { useState } from 'preact/hooks'
import Button from '../ui/Button.jsx'
import FormField from '../ui/FormField.jsx'
import TextField from '../ui/TextField.jsx'
import { notify } from '../../lib/dialog.js'
import BroadcastStatus from './BroadcastStatus.jsx'
import { GORAKU_GAMES, paramConfig, useGorakuAction } from './gorakuActions.js'

const config = (payloadName) => paramConfig('host_event', payloadName)
const nameConfig = config('name')
const burnConfig = config('burn_percent')
const durationConfig = config('duration_days')
const urlConfig = config('event_url')
const gamesConfig = config('games')
const prizeConfig = config('vscIntent')

const NAME_MAX = nameConfig.maxLength || 60
const BURN = { min: burnConfig.min ?? 0, max: burnConfig.max ?? 50 }
const DAYS = { min: durationConfig.min ?? 1, max: durationConfig.max ?? 30 }

const isUrl = (value) => {
  try {
    return Boolean(new URL(value).host)
  } catch {
    return false
  }
}

const inRange = (value, { min, max }) => value !== '' && Number(value) >= min && Number(value) <= max

/** Digits only, never above the maximum. */
const wholeNumber = (value, { max }) => {
  const digits = value.replace(/\D/g, '')
  return digits && Number(digits) > max ? String(max) : digits
}

function ConfiguredField({ param, label, helperText, helperTone, ...input }) {
  return (
    <FormField
      label={param.name || label}
      mandatory={param.mandatory}
      hintText={param.hintText}
      helperText={helperText}
      helperTone={helperTone}
    >
      {({ labelText }) => <TextField label={labelText} {...input} />}
    </FormField>
  )
}

export default function HostEventPopup({ onClose, aioha, user, hiveBalance = 0 }) {
  const [name, setName] = useState('')
  const [burnPercent, setBurnPercent] = useState('0')
  const [eventUrl, setEventUrl] = useState('')
  const [prize, setPrize] = useState('')
  const [days, setDays] = useState('7')
  const [games, setGames] = useState([])
  const { call, busy, error, needsApproval } = useGorakuAction(aioha, user)

  const prizeAmount = parseFloat(prize)
  const tooExpensive = prizeAmount > hiveBalance
  const badUrl = eventUrl !== '' && !isUrl(eventUrl)
  const valid =
    name !== '' &&
    inRange(burnPercent, BURN) &&
    inRange(days, DAYS) &&
    prizeAmount > 0 &&
    !tooExpensive &&
    !badUrl &&
    games.length > 0

  const changePrize = (event) => {
    const value = event.target.value.replace(',', '.')
    if (/^\d*(\.\d{0,3})?$/.test(value)) setPrize(value)
  }

  const toggleGame = (id) =>
    setGames((prev) => (prev.includes(id) ? prev.filter((other) => other !== id) : [...prev, id]))

  const create = () =>
    call(
      'host_event',
      {
        name,
        burn_percent: parseInt(burnPercent, 10),
        event_url: eventUrl || null,
        prize_pool: prizeAmount,
        duration_days: parseInt(days, 10),
        games,
      },
      (txId) => {
        onClose()
        notify(`Transaction ID: ${txId}`, { title: 'Event created' })
      },
    )

  return (
    <div className="form">
      <ConfiguredField
        param={nameConfig}
        label="Event Name"
        placeholder="My Awesome Event"
        maxLength={NAME_MAX}
        value={name}
        onInput={(event) => setName(event.target.value.slice(0, NAME_MAX))}
      />
      <ConfiguredField
        param={burnConfig}
        label="Burn Percent"
        inputMode="numeric"
        value={burnPercent}
        onInput={(event) => setBurnPercent(wholeNumber(event.target.value, BURN))}
      />
      <ConfiguredField
        param={durationConfig}
        label="Duration (days)"
        inputMode="numeric"
        value={days}
        onInput={(event) => setDays(wholeNumber(event.target.value, DAYS))}
      />
      <ConfiguredField
        param={prizeConfig}
        label="Prize Pool"
        inputMode="decimal"
        placeholder="0.000"
        value={prize}
        invalid={tooExpensive}
        onInput={changePrize}
        onBlur={() => prizeAmount >= 0 && setPrize(prizeAmount.toFixed(3))}
        helperText={`Available: ${hiveBalance.toFixed(3)} HIVE`}
        helperTone={tooExpensive ? 'err' : 'dim'}
      />
      <ConfiguredField
        param={urlConfig}
        label="Event URL"
        placeholder="https://example.com/event"
        value={eventUrl}
        invalid={badUrl}
        onInput={(event) => setEventUrl(event.target.value)}
      />
      <FormField label={gamesConfig.name || 'Games'} mandatory={gamesConfig.mandatory} hintText={gamesConfig.hintText}>
        {({ labelText }) => (
          <>
            <div className="upper mb-1">{labelText}</div>
            <div className="flex wrap gap-2">
              {GORAKU_GAMES.map((game) => {
                const chosen = games.includes(game.id)
                return (
                  <Button key={game.id} small active={chosen} aria-pressed={chosen} onClick={() => toggleGame(game.id)}>
                    {game.name}
                  </Button>
                )
              })}
            </div>
          </>
        )}
      </FormField>
      <Button variant="primary" block onClick={create} disabled={!valid || busy}>
        {busy ? 'Creating...' : 'Create Event'}
      </Button>
      <BroadcastStatus error={error} needsApproval={needsApproval} />
    </div>
  )
}
