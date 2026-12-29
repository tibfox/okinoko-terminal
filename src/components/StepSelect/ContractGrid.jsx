import { useAioha } from '@aioha/react-ui'
import { notify } from '../../lib/dialog.js'
import { playBeep } from '../../lib/beep.js'
import { useAccountActions } from '../terminal/useAccountActions.jsx'

const IS_DEV = import.meta.env.DEV

const Tile = ({ glyph, name, note, selected, onClick }) => (
  <button
    type="button"
    className="tile"
    aria-pressed={selected}
    onClick={() => {
      playBeep(500, 25, 'square')
      onClick()
    }}
  >
    <span className="tile__glyph" aria-hidden="true">{glyph}</span>
    <span className="tile__name">{name}</span>
    {note && <span className="tile__note">{note}</span>}
  </button>
)

/** "ŌKINOKO GORAKU (Games)" -> name and note on their own lines. */
const splitName = (name) => {
  const [, title, note] = name.match(/^(.*?)\s*[([](.+)[)\]]\s*$/) ?? [null, name, null]
  return { title, note }
}

export default function ContractGrid({ contracts, contractId, setContractId, setFnName }) {
  const { user } = useAioha()
  const { openDeploy } = useAccountActions()

  const visible = contracts.filter((contract) => !contract.visibleTo || contract.visibleTo.includes(user))

  return (
    <div className="tiles">
      {visible.map((contract) => {
        const { title, note } = splitName(contract.name)
        return (
          <Tile
            key={contract.vscId}
            glyph={contract.kanji || title.charAt(0)}
            name={title}
            note={note}
            selected={contractId === contract.vscId}
            onClick={() => {
              setContractId(contract.vscId)
              setFnName('')
            }}
          />
        )
      })}
      {IS_DEV && (
        <Tile
          glyph="+"
          name="Deploy"
          note="dev only"
          selected={false}
          onClick={() => (user ? openDeploy() : notify('Please connect your wallet first'))}
        />
      )}
    </div>
  )
}
