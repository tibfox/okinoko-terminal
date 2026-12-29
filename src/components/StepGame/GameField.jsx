import GameFieldBase from './GameFieldBase.jsx'
import GameFieldGomoku from './GameFieldGomoku.jsx'

// The type is a name or an id, depending on where the game was loaded.
const isGomoku = (type) => {
  const key = String(type || '').trim().toLowerCase()
  return key.includes('gomoku') || key === '3' || key === '6'
}

export default function GameField(props) {
  return isGomoku(props.game?.type) ? <GameFieldGomoku {...props} /> : <GameFieldBase {...props} />
}
