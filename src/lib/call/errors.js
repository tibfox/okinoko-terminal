/** Explains errors of wallets, Hive, the Magi node and the contracts in plain words. */

const OUT_OF_RC =
  'You have used up your RC, the free budget for actions on Magi. It refills by itself within 5 days. To play on right away, deposit some HBD.'

// First match wins. A function receives the match.
const EXPLANATIONS = [
  // Magi node
  [/minimum RC requirement|not enough RC\b/i, OUT_OF_RC],
  [/cost limit exceeded|gas_limit_hit|out of gas/i, 'This action needed more RC than it was given. Please try again.'],
  [/insufficient balance|insufficient funds$/i, 'There is not enough money on Magi for this.'],
  [/wrong net ID/i, 'This was signed for the wrong network. Check the network under System.'],
  [/contract not found/i, 'This contract does not exist on the selected network.'],

  // Games
  [/not your turn/i, 'It is not your turn yet.'],
  [/game not in progress/i, 'This game has not started yet or is already over.'],
  [/cannot join: state/i, 'Someone else has already joined this game, or it is over.'],
  [/meta missing/i, 'This game does not exist.'],
  [/opening phase in progress/i, 'The opening is not finished yet. Choose one of the opening options first.'],
  [/not in opening/i, 'The opening is already finished. Make a normal move.'],
  [/cell (is )?(already )?(occupied|taken)/i, 'This cell is already taken.'],
  [/column (is )?full/i, 'This column is full.'],
  [/timeout not|not timed out|too early/i, 'It is too early to claim this. Your opponent still has time.'],

  // Lotteries
  [/lottery is not active|deadline.*(passed|over)/i, 'This lottery is closed.'],
  [/lottery already executed/i, 'The winners of this lottery are already drawn.'],
  [/winner shares must sum/i, 'The winner shares must add up to 100%.'],
  [/donation account cannot be empty/i, 'Enter an account for the donation, or leave both donation fields empty.'],

  // Escrow, DAO, subscriptions
  [/arbitrator must be 3rd party/i, 'The arbitrator must be someone other than you and the receiver.'],
  [/escrow (\d+) not found/i, ([, id]) => `Escrow #${id} does not exist.`],
  [/invalid payout amount/i, 'One of the payouts has an invalid amount.'],
  [/execution delay until (\S+)/i, ([, date]) => `This proposal can only be executed after ${new Date(date).toLocaleString()}.`],
  [/still running until (\S+)/i, ([, date]) => `Voting is still running until ${new Date(date).toLocaleString()}.`],
  [/owner must transfer ownership/i, 'You own this DAO. Hand it to someone else with a proposal before you leave.'],
  [/insufficient funds/i, 'There is not enough money in the treasury.'],
  [/proposal is failed/i, 'This proposal did not pass, so it cannot be executed.'],
  [/duration must be higher/i, 'The proposal must run at least as long as the DAO requires.'],
  [/offer is not subscription-based/i, 'This offer is a one-time purchase, not a subscription.'],
  [/invalid interval/i, 'Choose one of the payment intervals of this offer.'],

  // Tokens and NFTs
  [/exceed(s|ing)? max(imum)? supply/i, 'That is more than the maximum supply allows.'],
  [/not (the )?owner|only owner|owner only/i, 'Only the owner can do this.'],
  [/paused/i, 'This contract is paused right now.'],

  // Wallets and Hive
  [/reject|cancel+ed|denied|declined/i, 'You cancelled the signature. Nothing was sent.'],
  [/missing required active|missing active/i, 'This needs the active key of your account. Log in with the active key and try again.'],
  [/does not have sufficient (funds|balance)|insufficient_balance/i, 'There is not enough money in your Hive wallet for this.'],
  [/please wait to transact|resource credits|rc mana/i, 'Your Hive account has no Resource Credits left. Wait a little or power up some HIVE.'],
  [/expired|timed? ?out/i, 'The request took too long and expired. Please try again.'],
  [/failed to fetch|network ?error|load failed/i, 'The network cannot be reached. Check your connection and try again.'],
  [/invalid amount|parse asset/i, 'The amount is not valid. Use numbers with up to 3 decimals.'],
]

/** The message inside whatever shape an error comes in. */
export function rawMessage(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'string') {
    try {
      const parsed = JSON.parse(error)
      if (parsed && typeof parsed === 'object') return rawMessage(parsed)
    } catch {
      // Plain text.
    }
    // Contracts add the place in their code: "msg: not your turn\nfile: :65348:65348"
    return error.replace(/^msg:\s*/i, '').replace(/\s*\n?file:[\s\S]*$/i, '').trim()
  }
  return rawMessage(error.err_msg || error.errMsg || error.error || error.message || error.err || error.reason || error.ret || '')
}

const asSentence = (text) => {
  const sentence = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

export function explainError(error) {
  const message = rawMessage(error)
  if (!message) return 'Something went wrong. Please try again.'
  for (const [pattern, text] of EXPLANATIONS) {
    const match = message.match(pattern)
    if (match) return typeof text === 'function' ? text(match) : text
  }
  return asSentence(message)
}
