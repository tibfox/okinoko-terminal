/**
 * What lies over the playfield while no game runs: title and instructions, the
 * countdown, or the result.
 *
 * gameConfig: { title, instructions[], subtitle, lostTitle, lostStats: { label, value }[], lostMessage }
 */
export default function GameOverlay({ gameState, countdown, gameConfig }) {
  if (gameState === 'countdown') {
    return (
      <div className="arcade__overlay">
        <div className="arcade__countdown">{countdown}</div>
      </div>
    )
  }

  if (gameState === 'ready') {
    return (
      <div className="arcade__overlay">
        <h3>{gameConfig.title}</h3>
        {gameConfig.instructions.map((line) => <p key={line}>{line}</p>)}
        {gameConfig.subtitle && <p className="dim">{gameConfig.subtitle}</p>}
        <p className="arcade__start">[SPACE] or [CLICK] to START</p>
      </div>
    )
  }

  if (gameState === 'lost') {
    return (
      <div className="arcade__overlay">
        <h3 className="err">{gameConfig.lostTitle || 'GAME OVER'}</h3>
        {gameConfig.lostStats?.map(({ label, value }) => <p key={label}>{label}: {value}</p>)}
        {gameConfig.lostMessage && <p className="dim">{gameConfig.lostMessage}</p>}
        <p className="arcade__start">[SPACE] or [CLICK] to TRY AGAIN</p>
      </div>
    )
  }

  return null
}
