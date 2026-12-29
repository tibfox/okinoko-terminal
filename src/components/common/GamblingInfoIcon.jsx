import { useContext } from 'preact/hooks'
import { PopupContext } from '../../popup/context.js'

function ResponsiblePlay({ isGame }) {
  return (
    <>
      <p>
        <b>@tibfox does not endorse gambling</b> and encourages responsible play.
      </p>
      {isGame && (
        <p>
          Playing is <b>100% optional</b> and if you want to join: <b>only stake what you can lose.</b>
        </p>
      )}
      <p>Gambling can become addictive - seek help if you need it.</p>
      <p className="m-0">
        If you think you have a gambling problem:{' '}
        <a href="https://www.gambleaware.org/" target="_blank" rel="noopener noreferrer">GambleAware</a>
      </p>
    </>
  )
}

export default function GamblingInfoIcon({ context = 'lottery', style }) {
  const { openPopup } = useContext(PopupContext)
  return (
    <button
      type="button"
      className="info-icon"
      style={style}
      aria-label="Responsible gambling info"
      title="Responsible play"
      onClick={(event) => {
        event.stopPropagation()
        openPopup({ title: 'Responsible Play', body: <ResponsiblePlay isGame={context === 'game'} /> })
      }}
    >
      [i]
    </button>
  )
}
