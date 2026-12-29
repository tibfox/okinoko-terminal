import ActionBar from '../../ui/ActionBar.jsx'
import Button from '../../ui/Button.jsx'

export default function ActionFooter({
  displayMode,
  pending,
  isSendEnabled,
  onCreate,
  onJoin,
  onMove,
  onBackToMode,
  onBackToGameList,
  showGameListButton = false,
  isSinglePlayerContract = false,
  yugiView,
  onBackToLeaderboard,
}) {
  const back = (() => {
    if (isSinglePlayerContract && yugiView === 'game') return { label: 'Leaderboard', run: onBackToLeaderboard }
    if (showGameListButton && onBackToGameList) return { label: 'Game List', run: onBackToGameList }
    return { label: 'Game Mode', run: onBackToMode }
  })()

  const action = (() => {
    if (!displayMode || isSinglePlayerContract) return null
    if (displayMode === 'g_create') return { label: 'Create Game', busy: 'Creating...', run: onCreate }
    if (displayMode === 'g_join') return { label: 'Join Game', busy: 'Joining...', run: onJoin }
    return { label: 'Send Move', busy: 'Sending...', run: onMove }
  })()

  return (
    <ActionBar>
      <Button onClick={back.run}>&lt; {back.label}</Button>
      {action && (
        <Button variant="primary" onClick={action.run} disabled={!isSendEnabled}>
          {pending ? action.busy : `${action.label} >`}
        </Button>
      )}
    </ActionBar>
  )
}
