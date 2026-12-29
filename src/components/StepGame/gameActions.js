import { confirmDialog } from '../../lib/dialog.js'

export const TIMEOUT_DAYS = 7

const act = (game, action) => ({ __gameId: game?.id ?? null, __gameAction: action, __gameCell: undefined })

export async function resignGame(game, hasOpponent, execute) {
  const question = hasOpponent
    ? 'Are you sure you want to resign from this game? This action cannot be undone.'
    : 'Are you sure you want to cancel this game? This action cannot be undone.'
  if (await confirmDialog(question, { confirmLabel: hasOpponent ? 'Resign' : 'Cancel game', cancelLabel: 'Back' })) {
    execute?.(act(game, 'g_resign'))
  }
}

export async function claimTimeout(game, execute) {
  const question = 'Are you sure you want to timeout your opponent? This action cannot be undone.'
  if (await confirmDialog(question, { confirmLabel: 'Claim timeout', cancelLabel: 'Back' })) {
    execute?.(act(game, 'g_timeout'))
  }
}
