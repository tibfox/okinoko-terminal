import { isBlank, isTrue, readParam, toNumber } from '../../lib/call/fields.js'
import { contractCall, metaActions, payouts, pollOptions } from '../../lib/call/formats.js'
import { getAssetSymbolsFromCookie } from '../terminal/providers/NetworkTypeProvider.jsx'
import Notice from '../ui/Notice.jsx'

const REVIEW_LABELS = {
  options: 'Answers',
  payouts: 'Treasury payouts',
  icc: 'Contract call',
  meta: 'Changes to the DAO',
}

const assetLabel = (asset) => {
  const symbols = getAssetSymbolsFromCookie()
  const key = asset.toLowerCase()
  if (key === 'hbd_savings' || key === 'tbd_savings') return symbols.sHBD
  if (key === 'hbd' || key === 'tbd') return symbols.HBD
  if (key === 'hive') return symbols.HIVE
  return asset.toUpperCase()
}

/** One wizard page: its fields, or a summary of everything on the last page. */
export default function WizardStep({ step, parameters = [], params = {}, renderField, renderHeader, isReviewStep = false }) {
  if (!step) return null
  if (isReviewStep) return <Review step={step} parameters={parameters} params={params} />

  return (
    <>
      {step.disabled && step.disabledMessage && <Notice tone="warn">{step.disabledMessage}</Notice>}
      {step.description && !step.disabled && <p className="dim m-0">{step.description}</p>}
      {!step.disabled && renderHeader?.(step)}
      <div className="wizard__content" inert={step.disabled || undefined}>
        {parameters.length === 0 && <p className="dim">No fields for this step.</p>}
        {parameters.map((param) => (
          <div key={param.name}>{renderField?.(param)}</div>
        ))}
      </div>
    </>
  )
}

function Review({ step, parameters, params }) {
  const isPoll = isTrue(params.forcePoll)
  const valueOf = (param) => readParam(params, param)

  // Optional fields left empty are not worth a line. A poll's answers are: empty means yes/no.
  const shown = parameters.filter(
    (param) => param.mandatory || !isBlank(valueOf(param)) || (param.payloadName === 'options' && isPoll),
  )

  return (
    <div className="wizard__content">
      <h3>{step.title}</h3>
      {shown.length === 0 && <p className="dim">No settings to review.</p>}
      <dl className="wizard__review">
        {shown.map((param) => (
          <div key={param.name}>
            <dt>{REVIEW_LABELS[param.payloadName] ?? param.name}</dt>
            <dd>{formatReviewValue(param, valueOf(param), params)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const Row = ({ label, children }) => (
  <span className="review-row">
    <span className="dim">{label}</span>
    <span className="accent break">{children}</span>
  </span>
)

const Rows = ({ children }) => <span className="col gap-1">{children}</span>

/** Values stored as text formats, by the contract's name for the parameter. */
const LIST_VIEWS = {
  options: (value) => {
    const options = pollOptions.parse(value)
    return (
      <Rows>
        {(options.length ? options : [{ text: 'No' }, { text: 'Yes' }]).map(({ text, url }) => (
          <span key={text} className="review-row">
            {text}
            {url && <a href={url} target="_blank" rel="noopener noreferrer" className="small">{url}</a>}
          </span>
        ))}
      </Rows>
    )
  },
  payouts: (value) => (
    <Rows>
      {payouts.parse(value).map(({ receiver, amount, asset }, index) => (
        <Row key={index} label={receiver}>{amount} {assetLabel(asset)}</Row>
      ))}
    </Rows>
  ),
  meta: (value, param) => (
    <Rows>
      {metaActions.parse(value).map(({ key, value: next }) => {
        const option = param.metaOptions?.find((candidate) => candidate.key === key)
        return <Row key={key} label={option?.label ?? key}>{option?.type === 'none' ? 'yes' : next}</Row>
      })}
    </Rows>
  ),
  icc: (value) => {
    const { contract, action, payload, amounts } = contractCall.parse(value)
    return (
      <Rows>
        <Row label="Contract">{contract}</Row>
        <Row label="Function">{action}</Row>
        {payload && <Row label="Payload">{payload}</Row>}
        {amounts.map(({ asset, amount }, index) => <Row key={index} label="Amount">{amount} {assetLabel(asset)}</Row>)}
      </Rows>
    )
  },
}

// Plain numbers that are money.
const COIN_PARAMS = ['stakeMin', 'proposalCost']

function formatReviewValue(param, value, params) {
  const showList = LIST_VIEWS[param.payloadName]
  if (showList) return showList(value, param)
  if (isBlank(value)) return <span className="dim">Not set</span>
  if (param.type === 'vscIntent') return toNumber(value.amount) > 0 ? `${value.amount} ${assetLabel(value.asset)}` : 'Nothing'
  if (param.type === 'bool') return isTrue(value) ? param.displayTrue ?? 'Yes' : param.displayFalse ?? 'No'
  if (COIN_PARAMS.includes(param.payloadName)) return `${value} ${assetLabel(params.vscIntent?.asset ?? 'HIVE')}`
  return String(value)
}
