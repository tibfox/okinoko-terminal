/** What to tell the user about an event. Pure, see test/alerts.test.js. */
const handle = (address) => `@${String(address ?? '').replace(/^hive:/, '')}`

/**
 * @param event   a row of the game events
 * @param game    { name, creator, joiner, next_turn_player | winner }, or undefined when the user is not part of it
 * @param user    hive: address
 * @returns {{ title, body } | null} null when there is nothing to say
 */
export function gameAlert(event, game, user) {
  if (!game || event.by === user || event.resigner === user) return null
  const opponent = handle(game.creator === user ? game.joiner : game.creator)
  const name = game.name || `Game #${event.id}`

  switch (event.event_type) {
    case 'joined':
      return game.creator === user
        ? { title: 'Your game has started!', body: `${opponent} joined "${name}".${game.next_turn_player === user ? ' It is your turn.' : ''}` }
        : null
    case 'move':
    case 'swap':
      return game.next_turn_player === user
        ? { title: 'Your turn!', body: `${opponent} made a move in "${name}".` }
        : null
    case 'resign':
      return { title: 'You won!', body: `${opponent} gave up in "${name}".` }
    case 'timeout':
      return event.timedout === user
        ? { title: 'Out of time', body: `${opponent} claimed the win in "${name}", because you did not move for 7 days.` }
        : null
    case 'won':
      return event.winner === user ? null : { title: 'You lost', body: `${opponent} won "${name}". Time for a rematch?` }
    case 'draw':
      return { title: 'Draw', body: `"${name}" against ${opponent} has no winner.` }
    default:
      return null
  }
}

/** @param tickets the user's rows of a lottery that was just drawn */
export function drawAlert(id, tickets) {
  if (!tickets?.length) return null
  const name = tickets[0].lottery_name || `Lottery #${id}`
  const won = tickets.filter((ticket) => ticket.is_winner)
  if (!won.length) return { title: 'The draw is over', body: `No luck this time in "${name}".` }
  const { win_amount: amount, asset } = won[0]
  return { title: 'You won the lottery!', body: `${Number(amount).toFixed(3)} ${String(asset).toUpperCase()} from "${name}" are yours.` }
}
