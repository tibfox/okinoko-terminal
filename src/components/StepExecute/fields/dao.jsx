/** Fields that only DAOs and their proposals have. */
import { useState } from 'preact/hooks'
import { isTrue, toAddress, toNumber } from '../../../lib/call/fields.js'
import { contractCall, metaActions, payouts, pollOptions } from '../../../lib/call/formats.js'
import { useAssetSymbols } from '../../terminal/providers/NetworkTypeProvider.jsx'
import Dropdown from '../../ui/Dropdown.jsx'
import Notice from '../../ui/Notice.jsx'
import Switch, { ModeSwitch } from '../../ui/Switch.jsx'
import TextField from '../../ui/TextField.jsx'
import EntryList from './EntryList.jsx'
import { TextParam } from './basic.jsx'

const DECIMAL = /^\d*([.]\d{0,3})?$/

/** Amount and asset side by side, as part of a list entry. */
function CoinInput({ amount, asset, onChange }) {
  const symbols = useAssetSymbols()
  return (
    <>
      <TextField
        label="Amount"
        inputMode="decimal"
        placeholder="0.000"
        value={amount}
        onInput={(e) => {
          const next = e.target.value.replace(',', '.')
          if (DECIMAL.test(next)) onChange({ amount: next })
          else e.target.value = amount
        }}
      />
      <Dropdown
        compact
        options={[
          { value: 'HIVE', label: symbols.HIVE },
          { value: 'HBD', label: symbols.HBD },
          { value: 'HBD_SAVINGS', label: symbols.stakedHBD },
        ]}
        value={asset.toUpperCase()}
        onChange={(next) => onChange({ asset: next === 'HBD_SAVINGS' ? 'hbd_savings' : next })}
      />
    </>
  )
}

const acceptCoin = (entry) => (toNumber(entry.amount) > 0 ? { ...entry, amount: toNumber(entry.amount).toFixed(3) } : null)

/** projects: from useDaoProjects() */
export function ProjectField({ value, onChange, projects }) {
  const describe = (project) =>
    [
      project.description,
      project.owner && `Owner: ${project.owner}`,
      `Members: ${project.memberCount}`,
      project.treasury.length > 0 && `Treasury: ${project.treasury.map(([asset, sum]) => `${sum.toFixed(3)} ${asset}`).join(', ')}`,
      `Proposal cost: ${project.proposalCost > 0 ? `${project.proposalCost.toFixed(3)} ${project.asset}` : 'free'}`,
    ].filter(Boolean).join(' • ')

  return (
    <Dropdown
      value={value ?? ''}
      onChange={(id) => onChange(Number(id))}
      placeholder={projects.length ? 'Select a DAO' : 'No accessible DAOs found'}
      options={projects.map((project) => ({
        value: String(project.id),
        label: `${project.name} (#${project.id})${project.role ? ` - ${project.role}` : ''}`,
        subtitle: describe(project),
      }))}
    />
  )
}

export function PollOptionsField({ value, onChange, isCustom, onCustomChange }) {
  const options = pollOptions.parse(value)
  return (
    <div className="col gap-3">
      <ModeSwitch off="Yes / No" on="Own answers" checked={isCustom} onChange={onCustomChange} />
      {isCustom && (
        <EntryList
          entries={options}
          onChange={(next) => onChange(pollOptions.format(next))}
          emptyEntry={{ text: '', url: '' }}
          emptyMessage="No answers yet. Add at least 2."
          addLabel="Add answer"
          accept={({ text, url }) => (text.trim() ? { text: text.trim(), url: url.trim() } : null)}
          renderEntry={({ text, url }) => <>{text}{url && <span className="block small dim">{url}</span>}</>}
          renderEditor={({ text, url }, update) => (
            <>
              <TextField label="Answer" className="grow" value={text} onInput={(e) => update({ text: pollOptions.clean(e.target.value) })} />
              <TextField label="Link (optional)" className="grow" value={url} onInput={(e) => update({ url: pollOptions.clean(e.target.value) })} />
            </>
          )}
        />
      )}
      {pollOptions.hasDuplicates(options) && <Notice tone="warn">The answers must be different.</Notice>}
    </div>
  )
}

export function PayoutsField({ value, onChange }) {
  return (
    <EntryList
      entries={payouts.parse(value)}
      onChange={(next) => onChange(payouts.format(next))}
      emptyEntry={{ receiver: '', amount: '', asset: 'HIVE' }}
      emptyMessage="No payouts yet."
      addLabel="Add payout"
      accept={(entry) => (toAddress(entry.receiver) ? acceptCoin({ ...entry, receiver: toAddress(entry.receiver) }) : null)}
      renderEntry={({ receiver, amount, asset }) => <>{receiver} <span className="accent">{amount} {asset}</span></>}
      renderEditor={({ receiver, amount, asset }, update) => (
        <>
          <TextField
            label="Receiver"
            placeholder="hive:username"
            className="grow"
            value={receiver}
            onInput={(e) => update({ receiver: e.target.value.trim() })}
          />
          <CoinInput amount={amount} asset={asset} onChange={update} />
        </>
      )}
    />
  )
}

const META_FORMATS = { int: /^-?\d+$/, float: /^-?\d+([.]\d+)?$/ }

function acceptMeta({ key, value }, options) {
  const option = options.find((candidate) => candidate.key === key)
  if (!option) return null
  if (option.staticValue !== undefined) return { key, value: String(option.staticValue) }
  if (option.type === 'bool') return { key, value: String(isTrue(value)) }
  const text = option.type === 'account' ? toAddress(value) : value.trim()
  const isValid = META_FORMATS[option.type]?.test(text) ?? text !== ''
  return isValid ? { key, value: text } : null
}

/** Settings of the DAO the proposal wants to change. p.metaOptions lists them. */
export function MetaActionsField({ p, value, onChange }) {
  const entries = metaActions.parse(value)
  const options = p.metaOptions ?? []
  const freeOptions = (ownKey) => options.filter(({ key }) => key === ownKey || !entries.some((entry) => entry.key === key))

  return (
    <EntryList
      entries={entries}
      onChange={(next) => onChange(metaActions.format(next))}
      emptyEntry={{ key: '', value: '' }}
      emptyMessage="No changes yet."
      addLabel="Add change"
      canAdd={freeOptions().length > 0}
      accept={(entry) => acceptMeta(entry, options)}
      renderEntry={({ key, value: current }) => <>{key} <span className="accent">= {current}</span></>}
      renderEditor={(entry, update, index) => {
        const option = options.find(({ key }) => key === entry.key)
        return (
          <>
            <Dropdown
              value={entry.key}
              placeholder="What to change"
              onChange={(key) => update({ key, value: '' })}
              options={freeOptions(index === null ? undefined : entries[index].key).map(({ key, hint }) => ({ value: key, label: key, subtitle: hint }))}
            />
            {option && option.staticValue === undefined && <MetaValue type={option.type} value={entry.value} onChange={(next) => update({ value: next })} />}
          </>
        )
      }}
    />
  )
}

function MetaValue({ type, value, onChange }) {
  if (type === 'bool') return <Switch checked={isTrue(value)} onChange={(on) => onChange(String(on))} label="New value" />
  return (
    <TextField
      label="New value"
      className="grow"
      inputMode={{ int: 'numeric', float: 'decimal' }[type]}
      placeholder={type === 'account' ? 'hive:username' : undefined}
      value={value}
      onInput={(e) => {
        const next = e.target.value
        onChange(type === 'float' ? next.replace(',', '.') : next)
      }}
    />
  )
}

export function ContractCallField({ label, value, onChange }) {
  const call = contractCall.parse(value)
  const update = (change) => onChange(contractCall.format({ ...call, ...change }))
  return (
    <div className="col gap-3">
      <span>{label}</span>
      <Notice tone="warn">Only the creator of the proposal can run this once the proposal has passed.</Notice>
      <TextParam label="Contract" placeholder="vsc1..." value={call.contract} onChange={(contract) => update({ contract })} />
      <TextParam label="Function" placeholder="swap" value={call.action} onChange={(action) => update({ action })} />
      <TextParam label="Payload" placeholder='{"from":"HIVE","to":"HBD"}' value={call.payload} onChange={(payload) => update({ payload })} />
      <EntryList
        entries={call.amounts}
        onChange={(amounts) => update({ amounts })}
        emptyEntry={{ amount: '', asset: 'HIVE' }}
        emptyMessage="No money is sent along."
        addLabel="Add amount"
        accept={acceptCoin}
        renderEntry={({ amount, asset }) => `${amount} ${asset}`}
        renderEditor={(entry, change) => <CoinInput {...entry} onChange={change} />}
      />
    </div>
  )
}

/** params.options and params.proposalIsPoll come from the proposal that is voted on. */
export function VoteField({ params, value, onChange }) {
  const { proposalOptions = params.options, proposalIsPoll, is_poll: isPoll } = params
  if (!isTrue(proposalIsPoll) && !isTrue(isPoll)) {
    return (
      <div className="flex items-center gap-3">
        <span>No</span>
        <Switch checked={isTrue(value)} onChange={(yes) => onChange(yes ? '1' : '0')} label="Your vote" />
        <span>Yes</span>
      </div>
    )
  }
  const options = Array.isArray(proposalOptions) ? proposalOptions : pollOptions.parse(proposalOptions).map(({ text }) => text)
  return (
    <Dropdown
      placeholder="Select your answer"
      value={value ?? ''}
      options={options.filter(Boolean).map((text, index) => ({ value: String(index), label: text }))}
      onChange={onChange}
    />
  )
}
