/**
 * The text formats the contracts expect for lists, each with its parser.
 * Everything the user builds in the form is stored as such a text.
 */
const split = (text, separator = ';') =>
  String(text ?? '').split(separator).map((entry) => entry.trim()).filter(Boolean)

/** Poll answers: "Yes###https://...;No" */
export const pollOptions = {
  parse: (text) =>
    split(text).map((entry) => {
      const [label = '', url = ''] = entry.split('###')
      return { text: label, url }
    }),
  format: (options) => options.map(({ text, url }) => (url ? `${text}###${url}` : text)).join(';'),
  /** The separators of the format cannot be part of an answer. */
  clean: (text) => text.replace(/###|\||;/g, ''),
  hasDuplicates: (options) => new Set(options.map(({ text }) => text.toLowerCase())).size !== options.length,
}

/** Treasury payouts: "hive:alice:1.000:HIVE;hive:bob:2.000:HBD" */
export const payouts = {
  parse: (text) =>
    split(text)
      .map((entry) => entry.split(':'))
      .filter((parts) => parts.length >= 3)
      .map(([prefix, name, amount, asset = 'HIVE']) => ({
        receiver: `${prefix}:${name}`,
        amount,
        asset: asset.toUpperCase(),
      })),
  format: (list) => list.map(({ receiver, amount, asset }) => `${receiver}:${amount}:${asset}`).join(';'),
}

const META_PREFIX = 'update_'

/** Changes to a DAO: "update_threshold=60;update_quorum=30" */
export const metaActions = {
  parse: (text) =>
    split(text)
      .filter((entry) => entry.includes('='))
      .map((entry) => {
        const at = entry.indexOf('=')
        return { key: entry.slice(0, at).replace(META_PREFIX, ''), value: entry.slice(at + 1) }
      }),
  format: (list) =>
    list
      .filter(({ key, value }) => key && value)
      .map(({ key, value }) => `${META_PREFIX}${key}=${value}`)
      .join(';'),
}

const ICC_AMOUNTS = /^[A-Za-z_]+=[0-9.]+(,[A-Za-z_]+=[0-9.]+)*$/

/** A call to another contract: "vsc1...|swap|{payload}|HIVE=1.000,HBD=2.000" */
export const contractCall = {
  parse: (text) => {
    const [contract = '', action = '', ...rest] = String(text ?? '').split('|')
    // The payload may contain the separator itself.
    const hasAmounts = rest.length >= 2 && ICC_AMOUNTS.test(rest.at(-1))
    const amounts = hasAmounts
      ? rest.at(-1).split(',').map((pair) => {
          const [asset, amount] = pair.split('=')
          return { asset, amount }
        })
      : []
    return { contract, action, payload: (hasAmounts ? rest.slice(0, -1) : rest).join('|'), amounts }
  },
  format: ({ contract, action, payload, amounts = [] }) => {
    const funds = amounts.filter(({ asset, amount }) => asset && amount).map(({ asset, amount }) => `${asset}=${amount}`)
    if (!contract && !action && !payload && !funds.length) return ''
    return [contract, action, payload, ...(funds.length ? [funds.join(',')] : [])].join('|')
  },
}

/** Lottery prizes in percent, highest first: "60,30,10" */
export const winnerShares = {
  parse: (text) =>
    String(text ?? '')
      .split(/[;,]/)
      .map((share) => parseInt(share, 10))
      .filter((share) => share > 0)
      .sort((a, b) => b - a),
  format: (shares) => [...shares].sort((a, b) => b - a).join(','),
}

/** Links and text of a lottery: "postUrl###donationUrl###description" */
export const lotteryMeta = {
  parse: (text) => {
    const [postUrl = '', donationUrl = '', ...description] = String(text ?? '').split('###')
    return { postUrl, donationUrl, description: description.join('###') }
  },
  format: ({ postUrl, donationUrl, description }) =>
    [postUrl, donationUrl, description].map((part) => String(part ?? '').replace(/#/g, '')).join('###'),
}

/**
 * Prizes of a random draw, one group per winner: "(50#hive,60#hbd);30#hive".
 * The form edits them per asset: [{ asset, isFixed, amounts: ['50', '30'] }]
 */
export const assetShares = {
  parse: (text) => {
    const winners = split(text).map((group) =>
      group.replace(/^\(|\)$/g, '').split(',').map((share) => {
        const [amount = '', asset = '', mode = ''] = share.trim().split('#')
        return { amount, asset: asset.toLowerCase(), isFixed: mode.toLowerCase() === 'fixed' }
      }).filter(({ asset }) => asset),
    )
    const assets = [...new Set(winners.flat().map(({ asset }) => asset))]
    return assets.map((asset) => {
      const shares = winners.map((winner) => winner.find((share) => share.asset === asset))
      return {
        asset,
        isFixed: shares.some((share) => share?.isFixed),
        // '0' stands for an amount that is still missing.
        amounts: shares.map((share) => (!share || share.amount === '0' ? '' : share.amount)),
      }
    })
  },
  format: (groups) => {
    const count = Math.max(0, ...groups.map(({ amounts }) => amounts.length))
    return Array.from({ length: count }, (_, winner) => {
      const shares = groups
        .filter(({ amounts }) => winner < amounts.length)
        .map(({ asset, isFixed, amounts }) => [amounts[winner] || '0', asset, ...(isFixed ? ['fixed'] : [])].join('#'))
      return shares.length > 1 ? `(${shares.join(',')})` : shares[0]
    }).join(';')
  },
  isValid: (groups) =>
    groups.every(({ amounts }) => {
      const numbers = amounts.map(Number)
      return numbers.every((n) => n > 0) && Math.abs(numbers.reduce((sum, n) => sum + n, 0) - 100) < 0.1
    }),
}

/** Prizes of named winners: "hive:alice#(50.0#hive,1.000#hbd#fixed);hive:bob#50.0#hive" */
export const formatWinners = (winners) =>
  (Array.isArray(winners) ? winners : [])
    .map(({ address, prizes = [] }) => {
      const list = prizes
        .filter(({ amount }) => parseFloat(amount) > 0)
        .map(({ amount, asset, isFixed }) =>
          isFixed ? `${parseFloat(amount).toFixed(3)}#${asset}#fixed` : `${parseFloat(amount).toFixed(1)}#${asset}`,
        )
      if (!address || !list.length) return ''
      return `${address}#${list.length > 1 ? `(${list.join(',')})` : list[0]}`
    })
    .filter(Boolean)
    .join(';')
