export function MaintenanceOverlay({ message }) {
  return (
    <div className="backdrop backdrop--overlay" role="alert">
      <div className="popup popup--dialog">
        <div className="window__bar">
          <span className="window__title">Please stand by</span>
        </div>
        <div className="popup__body popup__body--text">{message}</div>
        <div className="standby" aria-hidden="true" />
      </div>
    </div>
  )
}
