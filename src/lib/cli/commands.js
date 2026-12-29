/**
 * The commands of the command line. Each runs with its words and a context:
 *
 *   print(text, tone?)          a line of output; { text, command } makes it clickable
 *   user, funds(), sendCall(call), broadcast(ops)
 *   load(query, variables)      Hasura
 *   nav, login(), network, clear()
 *
 * Wrong input throws a UsageError, everything else any Error.
 */
import contractsCfg from '../../data/contracts'
import { ACTIVE_GAMES_QUERY, GAME_BY_ID_QUERY, GAME_MOVES_QUERY, OPEN_GAMES_QUERY } from '../../data/inarow_gql.js'
import { LOTTERY_QUERY, OPEN_LOTTERIES_QUERY } from '../../data/news_gql.js'
import { getBoardDimensions } from '../../components/StepGame/utils/boardDimensions.js'
import { landingRow, replayMoves, resolvePlayers } from '../../components/StepGame/utils/boardState.js'
import { GAME_TYPE_OPTIONS, typeNameFromId } from '../../components/StepGame/gameTypes.js'
import { DEEP_LINK_CONTRACT_IDS, DEEP_LINK_TYPES, generateDeepLinkUrl } from '../../hooks/useDeepLink.js'
import { setSoundEnabled } from '../beep.js'
import { buildCall } from '../call/payload.js'
import { formatMilli } from '../funds.js'
import { setAlertsOn } from '../notifications.js'
import { ACCENTS, saveAccent } from '../theme.js'
import { depositOp, stakeOps, unstakeOp, withdrawOp } from '../walletOps.js'
import { drawBoard, parseCell, parseGameType, parseId, parseMoney, UsageError } from './parse.js'

const GAMES = DEEP_LINK_CONTRACT_IDS[DEEP_LINK_TYPES.GAME]
const LOTTERY = DEEP_LINK_CONTRACT_IDS[DEEP_LINK_TYPES.LOTTERY]

const handle = (address) => `@${String(address ?? '').replace(/^hive:/, '')}`
const gameLabel = (type) => GAME_TYPE_OPTIONS.find(({ id }) => id === Number(type))?.label ?? 'Game'
const betLabel = ({ betamount, betasset }) => (betamount > 0 ? `${formatMilli(betamount)} ${betasset.toUpperCase()}` : 'for fun')
const onOff = (text) => {
  if (text !== 'on' && text !== 'off') throw new UsageError('Say on or off.')
  return text === 'on'
}

const sendGame = (ctx, params) => ctx.sendCall({ contractId: GAMES, ...buildCall({ parse: 'game' }, params) })

const requireUser = (ctx) => {
  if (!ctx.user) throw new Error('Connect your wallet first: type login')
}

async function findGame(ctx, id, kind) {
  const data = await ctx.load(GAME_BY_ID_QUERY, { gameId: id })
  const game = data[kind]?.[0]
  if (game) return game
  if (kind === 'lobby' && data.active?.length) throw new Error(`Game #${id} has already started.`)
  throw new Error(`Game #${id} was not found among the ${kind === 'lobby' ? 'open' : 'running'} games.`)
}

/** The board of a running game as it is on the chain now. */
async function loadBoard(ctx, id) {
  const game = await findGame(ctx, id, 'active')
  if (!game.joiner) throw new Error(`Nobody has joined game #${id} yet.`)
  const size = getBoardDimensions(typeNameFromId(game.type))
  const data = await ctx.load(GAME_MOVES_QUERY, { gameId: id })
  const stones = data.swaps.filter(({ operation }) => ['place', 'add'].includes(operation))
  const { board } = replayMoves(size, data.moves, resolvePlayers({ playerX: game.x_player, playerY: game.o_player, creator: game.creator }, data.joins[0]), stones)
  return { game, size, board }
}

const PLACES = {
  home: (nav) => nav.openPage(0),
  contracts: (nav) => nav.openContract(''),
  ...Object.fromEntries(
    [['games', 'Ināro'], ['lottery', 'Takara'], ['nfts', 'NFTs'], ['tokens', 'Tokens'], ['escrow', 'Esukurō']].map(([place, name]) => [
      place,
      (nav) => nav.openContract(contractsCfg.contracts.find((contract) => contract.name.includes(name)).vscId),
    ]),
  ),
}

export const COMMANDS = [
  {
    name: 'help', usage: 'help [command]', about: 'Shows all commands, or how one works',
    run: ([name], { print }) => {
      if (!name) {
        for (const { group, name: command, about } of COMMANDS) {
          if (group) print(group, 'accent')
          print({ text: `  ${command.padEnd(10)} ${about}`, command })
        }
        return
      }
      const command = COMMANDS.find((candidate) => candidate.name === name)
      if (!command) throw new UsageError(`There is no command "${name}".`)
      print(command.about)
      print(`Usage: ${command.usage}`, 'accent')
    },
  },

  {
    group: 'Games', name: 'games', usage: 'games', about: 'Lists the games you can join',
    run: async (_, ctx) => {
      const { games } = await ctx.load(OPEN_GAMES_QUERY)
      if (!games.length) ctx.print('No open games. Start one: create connect4')
      for (const game of games) {
        const isMine = game.creator === ctx.address
        ctx.print({
          text: `#${String(game.id).padEnd(5)} ${gameLabel(game.type).padEnd(17)} ${betLabel(game).padEnd(13)} ${isMine ? 'your game' : handle(game.creator)}`,
          command: isMine ? `share ${game.id}` : `join ${game.id}`,
        })
      }
    },
  },
  {
    name: 'mygames', usage: 'mygames', about: 'Lists your running games',
    run: async (_, ctx) => {
      requireUser(ctx)
      const { games } = await ctx.load(ACTIVE_GAMES_QUERY, { user: ctx.address })
      if (!games.length) ctx.print('You have no running games.')
      for (const game of games) {
        const opponent = game.creator === ctx.address ? game.joiner : game.creator
        ctx.print({
          text: `#${String(game.id).padEnd(5)} ${gameLabel(game.type).padEnd(17)} ${handle(opponent).padEnd(18)} ${game.next_turn_player === ctx.address ? 'YOUR TURN' : 'waiting'}`,
          command: `board ${game.id}`,
        })
      }
    },
  },
  {
    name: 'create', usage: 'create <game> [bet] [hive|hbd] ["name"]   e.g. create connect4 1 hive "Beat me"', about: 'Creates a game',
    run: ([game, ...rest], ctx) => {
      requireUser(ctx)
      const type = parseGameType(game)
      const hasBet = /^[\d.,]+$/.test(rest[0] ?? '')
      const hasAsset = hasBet && /^(hive|hbd)$/i.test(rest[1] ?? '')
      const bet = hasBet && Number(rest[0]) !== 0 ? parseMoney(rest[0], hasAsset ? rest[1] : 'hive') : null
      const name = rest.slice(hasBet ? (hasAsset ? 2 : 1) : 0).join(' ').replace(/\|/g, '')
      return sendGame(ctx, { __gameAction: 'g_create', __gameCreateType: type, __gameCreateName: name, __gameCreateBet: bet })
    },
  },
  {
    name: 'join', usage: 'join <game number>', about: 'Joins a game and pays its bet',
    run: async ([number], ctx) => {
      requireUser(ctx)
      const game = await findGame(ctx, parseId(number), 'lobby')
      if (game.creator === ctx.address) throw new Error('This is your own game. Share it to find an opponent.')
      ctx.print(`Joining ${gameLabel(game.type)} by ${handle(game.creator)}, ${betLabel(game)}`)
      return sendGame(ctx, { __gameAction: 'g_join', __gameId: game.id, __gameIntentAmount: game.betamount / 1000, __gameIntentAsset: game.betasset })
    },
  },
  {
    name: 'board', usage: 'board <game number>', about: 'Draws the board of a running game',
    run: async ([number], ctx) => {
      const { game, size, board } = await loadBoard(ctx, parseId(number))
      ctx.print(`X ${handle(game.x_player)}   O ${handle(game.o_player)}`)
      ctx.print(drawBoard(board, size), 'bright')
      const isMine = game.next_turn_player === ctx.address
      ctx.print(isMine ? { text: `Your turn: move ${game.id} <cell>`, command: `move ${game.id} ` } : `Waiting for ${handle(game.next_turn_player)}`)
    },
  },
  {
    name: 'move', usage: 'move <game number> <cell>   e.g. move 12 B2, or move 12 D for Connect 4', about: 'Makes a move',
    run: async ([number, cell], ctx) => {
      requireUser(ctx)
      const { game, size, board } = await loadBoard(ctx, parseId(number))
      const { row: typedRow, col } = parseCell(cell, size)
      const isConnect4 = typeNameFromId(game.type) === 'Connect4'
      const row = isConnect4 ? landingRow(board, size, col) : typedRow
      if (row === null) throw new UsageError(isConnect4 ? 'This column is full.' : 'The row is missing, e.g. B2.')
      return sendGame(ctx, { __gameAction: 'g_move', __gameId: game.id, __gameCell: `${row}|${col}` })
    },
  },
  {
    name: 'resign', usage: 'resign <game number>', about: 'Gives up a game, or takes back an open one',
    run: async ([number], ctx) => {
      requireUser(ctx)
      const id = parseId(number)
      if (await ctx.confirm(`Do you really want to give up game #${id}?`)) return sendGame(ctx, { __gameAction: 'g_resign', __gameId: id })
      return ctx.print('Nothing was sent.')
    },
  },

  {
    group: 'Lottery', name: 'lotteries', usage: 'lotteries', about: 'Lists the running lotteries',
    run: async (_, ctx) => {
      const { lotteries } = await ctx.load(OPEN_LOTTERIES_QUERY)
      if (!lotteries.length) ctx.print('No lottery is running.')
      for (const lottery of lotteries) {
        ctx.print({
          text: `#${String(lottery.id).padEnd(5)} ${lottery.name}, ticket ${Number(lottery.ticket_price).toFixed(3)} HIVE, ${lottery.total_tickets_sold} sold`,
          command: `buy ${lottery.id} 1`,
        })
      }
    },
  },
  {
    name: 'buy', usage: 'buy <lottery number> [tickets]   e.g. buy 13 5', about: 'Buys lottery tickets',
    run: async ([number, count = '1'], ctx) => {
      requireUser(ctx)
      const id = parseId(number)
      if (!/^[1-9]\d*$/.test(count)) throw new UsageError('How many tickets?')
      const lottery = (await ctx.load(LOTTERY_QUERY, { id })).lotteries[0]
      if (!lottery) throw new Error(`Lottery #${id} is not running.`)
      const total = (Number(lottery.ticket_price) * Number(count)).toFixed(3)
      ctx.print(`${count} ${count === '1' ? 'ticket' : 'tickets'} for "${lottery.name}": ${total} HIVE`)
      return ctx.sendCall({
        contractId: LOTTERY,
        action: 'join_lottery',
        payload: id,
        intents: [{ type: 'transfer.allow', args: { limit: total, token: 'hive' } }],
      })
    },
  },

  {
    group: 'Wallet', name: 'balance', usage: 'balance', about: 'Shows your money on Magi and Hive',
    run: async (_, ctx) => {
      requireUser(ctx)
      const funds = await ctx.funds()
      if (!funds) throw new Error('Your balance could not be loaded. Please try again.')
      ctx.print(`${''.padEnd(6)}${'MAGI'.padStart(12)}${'HIVE WALLET'.padStart(14)}`, 'dim')
      for (const asset of ['hive', 'hbd']) {
        ctx.print(`${asset.toUpperCase().padEnd(6)}${formatMilli(funds.magi[asset]).padStart(12)}${formatMilli(funds.l1[asset]).padStart(14)}`)
      }
      ctx.print(`${'sHBD'.padEnd(6)}${formatMilli(funds.magi.hbd_savings).padStart(12)}`)
      ctx.print(`${'RC'.padEnd(6)}${(funds.rc / 1000).toFixed(3).padStart(12)}`)
    },
  },
  ...[
    ['deposit', 'Moves money from Hive to Magi', depositOp],
    ['withdraw', 'Moves money from Magi to Hive', withdrawOp],
  ].map(([name, about, buildOp]) => ({
    name, about, usage: `${name} <amount> <hive|hbd>   e.g. ${name} 5 hive`,
    run: ([amount, asset], ctx) => {
      requireUser(ctx)
      if (!asset) throw new UsageError('Say hive or hbd.')
      return ctx.broadcast([buildOp(ctx.user, ctx.network, parseMoney(amount, asset))])
    },
  })),
  {
    name: 'stake', usage: 'stake <amount>', about: 'Stakes HIVE for consensus (node operators)',
    run: async ([amount], ctx) => {
      requireUser(ctx)
      return ctx.broadcast(stakeOps(ctx.user, ctx.network, { ...parseMoney(amount), funds: await ctx.funds() }))
    },
  },
  {
    name: 'unstake', usage: 'unstake <amount>', about: 'Takes HIVE back from consensus, about a day',
    run: ([amount], ctx) => {
      requireUser(ctx)
      return ctx.broadcast([unstakeOp(ctx.user, ctx.network, parseMoney(amount))])
    },
  },

  {
    group: 'Terminal', name: 'go', usage: `go <${Object.keys(PLACES).join('|')}>`, about: 'Opens a part of the terminal',
    run: ([place], { nav }) => {
      const open = PLACES[place?.toLowerCase()]
      if (!open) throw new UsageError(`Where to? ${Object.keys(PLACES).join(', ')}.`)
      open(nav)
    },
  },
  {
    name: 'open', usage: 'open <game number>, or open lottery <number>', about: 'Opens a game or lottery in the main window',
    run: (words, { nav }) => {
      const [type, number] = words.length > 1 ? words : [DEEP_LINK_TYPES.GAME, words[0]]
      if (!DEEP_LINK_CONTRACT_IDS[type]) throw new UsageError('Say game or lottery.')
      nav.openLink(type, parseId(number))
    },
  },
  {
    name: 'share', usage: 'share <game number>', about: 'Copies a link to a game',
    run: async ([number], { print, copy }) => {
      const url = generateDeepLinkUrl(DEEP_LINK_TYPES.GAME, parseId(number))
      print(`${(await copy(url)) ? 'Copied: ' : ''}${url}`)
    },
  },
  {
    name: 'color', usage: `color <${ACCENTS.map(({ label }) => label.toLowerCase()).join('|')}>`, about: 'Changes the colour of the screen',
    run: ([name]) => {
      const accent = ACCENTS.find(({ label }) => label.toLowerCase() === name?.toLowerCase())
      if (!accent) throw new UsageError('Choose a colour.')
      saveAccent(accent.value)
    },
  },
  { name: 'sound', usage: 'sound <on|off>', about: 'Switches the beeps', run: ([state]) => setSoundEnabled(onOff(state)) },
  {
    name: 'alerts', usage: 'alerts <on|off>', about: 'Notifies you when it is your turn',
    run: async ([state], { print }) => {
      const wanted = onOff(state)
      const isOn = await setAlertsOn(wanted)
      if (wanted && !isOn) throw new Error('Your browser blocks notifications for this site. Allow them in the site settings.')
      print(isOn ? 'Alerts are on while the terminal is open in a tab.' : 'Alerts are off.')
    },
  },
  { name: 'login', usage: 'login', about: 'Connects or changes your wallet', run: (_, { login }) => login() },
  { name: 'clear', usage: 'clear', about: 'Empties this output', run: (_, { clear }) => clear() },
]
