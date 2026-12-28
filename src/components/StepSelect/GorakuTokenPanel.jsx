import { useContext } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import Button from '../ui/Button.jsx'
import { PopupContext } from '../../popup/context.js'
import { useAccountBalances } from '../terminal/providers/AccountBalanceProvider.jsx'
import BuyTokensPopup from '../StepGoraku/BuyTokensPopup.jsx'
import ClaimTokensPopup from '../StepGoraku/ClaimTokensPopup.jsx'
import HostEventPopup from '../StepGoraku/HostEventPopup.jsx'
import { DUMMY_USER_STATS as stats } from '../StepGoraku/dummyLeaderboard.js'
import { Facts } from './DetailView.jsx'

export default function GorakuTokenPanel() {
  const { user, aioha } = useAioha()
  const { openPopup, closePopup } = useContext(PopupContext)
  const { balances } = useAccountBalances()

  const open = (title, Popup) =>
    openPopup({
      title,
      body: () => (
        <Popup
          onClose={closePopup}
          aioha={aioha}
          user={user}
          currentTokens={stats.gameTokens}
          hiveBalance={Number(balances?.hive ?? 0) / 1000}
        />
      ),
    })

  return (
    <div className="col gap-3">
      <Facts
        rows={[
          ['Your tokens', stats.gameTokens],
          ['Days in season', stats.daysInSeason],
          ['Season pot', stats.seasonPot],
        ]}
      />
      <div className="flex wrap gap-2">
        <Button small variant="primary" onClick={() => open('Claim Tokens', ClaimTokensPopup)}>Claim Tokens</Button>
        <Button small onClick={() => open('Buy Tokens', BuyTokensPopup)}>Buy Tokens</Button>
        <Button small onClick={() => open('Host Event', HostEventPopup)}>Host Event</Button>
        <Button small disabled>Send Token</Button>
        <Button small disabled>Execute Season</Button>
      </div>
    </div>
  )
}
