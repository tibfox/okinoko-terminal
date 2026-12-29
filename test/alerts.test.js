import test from 'node:test'
import assert from 'node:assert/strict'
import { drawAlert, gameAlert } from '../src/lib/alerts.js'

const ME = 'hive:me'
const YOU = 'hive:you'
const game = { name: 'Duel', creator: ME, joiner: YOU, next_turn_player: ME }
const title = (event, state = game) => gameAlert({ id: 1, ...event }, state, ME)?.title

test('the opponent\'s move is announced, my own is not', () => {
  assert.equal(title({ event_type: 'move', by: YOU }), 'Your turn!')
  assert.equal(title({ event_type: 'move', by: ME }), undefined)
  assert.equal(title({ event_type: 'swap', by: YOU }, { ...game, next_turn_player: YOU }), undefined)
})

test('other people\'s games stay quiet', () => {
  assert.equal(title({ event_type: 'move', by: YOU }, undefined === game ? game : null), undefined)
})

test('only the creator hears about a new opponent', () => {
  assert.match(gameAlert({ id: 1, event_type: 'joined', by: YOU }, game, ME).body, /@you joined "Duel". It is your turn/)
  assert.equal(title({ event_type: 'joined', by: ME }, { ...game, creator: YOU, joiner: ME }), undefined)
})

test('endings', () => {
  assert.equal(title({ event_type: 'resign', by: YOU, resigner: YOU }), 'You won!')
  assert.equal(title({ event_type: 'resign', resigner: ME }), undefined)
  assert.equal(title({ event_type: 'won', winner: YOU }), 'You lost')
  assert.equal(title({ event_type: 'won', winner: ME }), undefined)
  assert.equal(title({ event_type: 'timeout', timedout: ME, by: YOU }), 'Out of time')
})

test('draws only matter to those with a ticket', () => {
  assert.equal(drawAlert(3, []), null)
  assert.equal(drawAlert(3, [{ lottery_name: 'L', is_winner: false }]).title, 'The draw is over')
  assert.match(drawAlert(3, [{ is_winner: true, win_amount: 27.84, asset: 'hive' }]).body, /27.840 HIVE from "Lottery #3"/)
})
