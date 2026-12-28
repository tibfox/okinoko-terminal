import { getAssetSymbolsFromCookie } from '../terminal/providers/NetworkTypeProvider.jsx'
import Notice from '../ui/Notice.jsx'

const REVIEW_LABELS = {
  options: 'Answers',
  payoutInstructions: 'Treasury Payouts',
  payouts: 'Treasury Payouts',
  icc: 'Inter-Contract Call',
}

const isTrue = (value) => value === true || value === 'true'
const isEmpty = (value) => value === undefined || value === null || value === ''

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
  const isPoll = isTrue(params['Poll Mode']) || isTrue(params.forcePoll)
  const valueOf = (param) => params[param.name] ?? params[param.payloadName]

  // Optional fields left empty are not worth a line. A poll's answers are: empty means yes/no.
  const shown = parameters.filter(
    (param) => param.mandatory || !isEmpty(valueOf(param)) || (param.payloadName === 'options' && isPoll),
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

/**
 * Format a parameter value for display in the review step
 */
function formatReviewValue(param, value, allParams = {}) {
  // Handle options field first (even if empty, to show default)
  if (param.payloadName === 'options') {
    const strValue = String(value ?? '')
    // Parse options with URL support: "Option A###https://url.com;Option B"
    const options = strValue
      .split(';')
      .map(o => o.trim())
      .filter(Boolean)
      .map(o => {
        const parts = o.split('###')
        return { text: parts[0] || '', url: parts[1] || '' }
      })
    if (options.length === 0) {
      return (
        <span className="col gap-1">
          <span className="review-row">No</span>
          <span className="review-row">Yes</span>
          <span className="dim small">(default)</span>
        </span>
      )
    }
    return (
      <span className="col gap-1">
        {options.map((opt, idx) => (
          <span
            key={idx} className="review-row"
          >
            <span>{opt.text}</span>
            {opt.url && (
              <a
                href={opt.url}
                target="_blank"
                rel="noopener noreferrer"
                className="small"
                onClick={(e) => e.stopPropagation()}
              >
                {opt.url}
              </a>
            )}
          </span>
        ))}
      </span>
    )
  }

  // Handle payout instructions field
  if (param.payloadName === 'payoutInstructions' || param.payloadName === 'payouts') {
    const strValue = String(value ?? '')

    // Parse format: hive:user:amount:asset;hive:user2:amount2:asset2
    const payouts = strValue
      .split(';')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const parts = entry.split(':')
        if (parts.length < 3) return null
        const receiver = parts.slice(0, 2).join(':') // hive:username
        const amount = parts[2]
        const asset = parts[3] || 'HIVE'
        return { receiver, amount, asset }
      })
      .filter(Boolean)

    if (payouts.length === 0) {
      return <span className="dim">No payouts</span>
    }


    return (
      <span className="col gap-1">
        {payouts.map((payout, idx) => (
          <span key={idx} className="review-row">
            <span className="text">
              {payout.receiver}
            </span>
            <span className="accent">
              {payout.amount} {assetLabel(payout.asset)}
            </span>
          </span>
        ))}
      </span>
    )
  }

  // Handle ICC (Inter-Contract Call) field
  if (param.type === 'icc' || param.payloadName === 'icc') {
    const strValue = String(value ?? '')
    if (!strValue) {
      return <span className="dim">No inter-contract call</span>
    }

    // Parse format: vsc1abc...|swap|{"from":"HIVE","to":"HBD"}|HIVE=1.000,HBD=2.000
    // Using | as delimiter (same as CSV format)
    const parts = strValue.split('|')

    let contract = ''
    let action = ''
    let jsonParams = ''
    let amountsStr = ''
    const amountPattern = /^([A-Za-z_]+=[0-9.]+)(,[A-Za-z_]+=[0-9.]+)*$/

    if (parts.length >= 1) contract = parts[0] || ''
    if (parts.length >= 2) action = parts[1] || ''
    if (parts.length >= 3) {
      // Check if last part looks like amounts (asset=amount,asset=amount)
      const lastPart = parts[parts.length - 1]
      if (parts.length >= 4 && amountPattern.test(lastPart)) {
        // Last part is amounts, rejoin middle parts as payload (in case payload contains |)
        amountsStr = lastPart
        jsonParams = parts.slice(2, -1).join('|')
      } else {
        // No amounts, rejoin all parts after action as payload (in case payload contains |)
        jsonParams = parts.slice(2).join('|')
      }
    }

    // Parse amounts string to array
    const amounts = amountsStr
      ? amountsStr.split(',').map(pair => {
          const [asset, amount] = pair.split('=')
          return { asset: asset || '', amount: amount || '' }
        }).filter(a => a.asset && a.amount)
      : []


    return (
      <span className="col gap-1">
        {contract && (
          <span className="review-row">
            <span className="dim">Contract</span>
            <span className="accent">{contract}</span>
          </span>
        )}
        {action && (
          <span className="review-row">
            <span className="dim">Action</span>
            <span className="accent">{action}</span>
          </span>
        )}
        {jsonParams && (
          <span className="review-row">
            <span className="dim">Payload</span>
            <span className="accent break">{jsonParams}</span>
          </span>
        )}
        {amounts.length > 0 && (
          <span className="review-row">
            <span className="dim">Amounts</span>
            <span className="accent col items-end gap-1">
              {amounts.map((a, i) => (
                <span key={i}>{a.amount} {assetLabel(a.asset)}</span>
              ))}
            </span>
          </span>
        )}
      </span>
    )
  }

  // Handle Meta Actions field
  if (param.payloadName === 'meta') {
    const strValue = String(value ?? '')
    if (!strValue) {
      return <span className="dim">No meta actions</span>
    }

    // Parse format: key=value;key2=value2
    const metaActions = strValue
      .split(';')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const eqIndex = entry.indexOf('=')
        if (eqIndex === -1) return { key: entry, value: '' }
        return {
          key: entry.substring(0, eqIndex),
          value: entry.substring(eqIndex + 1),
        }
      })

    if (metaActions.length === 0) {
      return <span className="dim">No meta actions</span>
    }


    return (
      <span className="col gap-1">
        {metaActions.map((meta, idx) => (
          <span key={idx} className="review-row">
            <span className="text">
              {meta.key}
            </span>
            <span className="accent">
              {meta.value}
            </span>
          </span>
        ))}
      </span>
    )
  }

  if (value === undefined || value === null || value === '') {
    return <span className="dim">Not set</span>
  }

  // Handle vscIntent type (amount + asset)
  if (param.type === 'vscIntent' && typeof value === 'object') {
    const amount = value.amount || '0'
    const asset = value.asset || 'HIVE'
    return `${amount} ${asset}`
  }

  // Handle numeric fields that should show the asset (stake, cost fields)
  if (param.type === 'number') {
    const payloadName = (param.payloadName || '').toLowerCase()
    const shouldShowAsset = payloadName === 'stakemin' || payloadName === 'proposalcost'
    if (shouldShowAsset) {
      // Get asset from vscIntent field
      const vscIntent = allParams['Initial deposit (stake + treasury)'] || allParams['vscIntent'] || {}
      const asset = vscIntent.asset || 'HIVE'
      return `${value} ${asset}`
    }
  }

  // Handle boolean type
  if (param.type === 'bool') {
    const boolVal = value === true || value === 'true' || value === '1'
    // Use display labels if available
    const trueLabel = param.displayTrue ?? param.DisplayTrue ?? param.display_true ?? 'Yes'
    const falseLabel = param.displayFalse ?? param.DisplayFalse ?? param.display_false ?? 'No'
    return boolVal ? trueLabel : falseLabel
  }

  // Handle arrays
  if (Array.isArray(value)) {
    return value.join(', ') || <span className="dim">None</span>
  }

  // Handle objects
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}
