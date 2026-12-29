import { useContext, useState } from 'preact/hooks'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'
import { addFunds, joinDao, leaveDao } from '../../lib/dao/calls.js'
import { isOpen, PHASE_LABELS, phaseOf } from '../../lib/dao/model.js'
import { confirmDialog } from '../../lib/dialog.js'
import { PopupContext } from '../../popup/context.js'
import AssetAmountInput from '../common/AssetAmountInput.jsx'
import ShareButton from '../common/ShareButton.jsx'
import { DetailColumns, DetailHead, DetailView, Facts } from '../StepSelect/DetailView.jsx'
import { useAccountBalances } from '../terminal/providers/AccountBalanceProvider.jsx'
import Button from '../ui/Button.jsx'
import { Collapsible } from '../ui/Collapsible.jsx'
import Notice from '../ui/Notice.jsx'
import { ModeSwitch } from '../ui/Switch.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import { formatCoins, formatHours, formatTreasury, handle } from './format.js'
import useDaoAction from './useDaoAction.js'

const PROPOSAL_TABS = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
]

export default function DaoDetail({ dao, user, onChanged, onCreateProposal, onOpenProposal }) {
  const { openPopup, closePopup } = useContext(PopupContext)
  const { run, busy } = useDaoAction(onChanged)
  const [tab, setTab] = useState('open')

  const canPropose = (dao.isMember || !dao.membersOnly) && !(dao.isStakeWeighted && dao.totalStake === 0)
  const proposals = dao.proposals.filter((proposal) => isOpen(phaseOf(proposal, dao)) === (tab === 'open'))

  const openFunds = () =>
    openPopup({
      title: 'Add money',
      width: '520px',
      body: () => <AddFunds dao={dao} onSend={async (funds) => (await run(addFunds(dao, funds))) && closePopup()} />,
    })

  const leave = async () => {
    const stake = dao.members.find(({ account }) => account === user)?.stake
    const text =
      `Leaving "${dao.name}" takes two steps. The first one starts a waiting time of ${formatHours(dao.leaveCooldown)}. ` +
      `Press Leave again after that to finish${stake > 0 ? ` and get your stake of ${formatCoins(stake, dao.asset)} back` : ''}.`
    if (await confirmDialog(text, { title: 'Leave DAO', confirmLabel: 'Continue' })) run(leaveDao(dao))
  }

  return (
    <DetailView>
      <DetailHead title={dao.name} description={dao.description} account={dao.owner}>
        {!dao.isMember && (
          <Button small variant="primary" disabled={Boolean(busy) || dao.isPaused} onClick={() => run(joinDao(dao))}>
            {busy === 'project_join' ? 'Joining...' : `Join${dao.stakeMin > 0 ? ` for ${formatCoins(dao.stakeMin, dao.asset)}` : ' for free'}`}
          </Button>
        )}
        {canPropose && <Button small variant="primary" onClick={onCreateProposal}>Create proposal</Button>}
        {dao.url && <Button small onClick={() => window.open(dao.url, '_blank', 'noopener')}>Website</Button>}
        <ShareButton type={DEEP_LINK_TYPES.DAO} id={dao.id} />
        {dao.isMember && !dao.isOwner && (
          <Button small variant="quiet" disabled={Boolean(busy)} onClick={leave}>{busy === 'project_leave' ? 'Sending...' : 'Leave'}</Button>
        )}
      </DetailHead>

      {dao.isPaused && <Notice tone="warn">This DAO is paused. Only a proposal that ends the pause can still run.</Notice>}
      {dao.isWhitelistOnly && !dao.isMember && <Notice tone="dim">Only accounts that were approved before can join.</Notice>}

      <DetailColumns>
        <Collapsible title="Proposals">
          <Tabs small tabs={PROPOSAL_TABS} activeTab={tab} onChange={setTab} />
          <div className="col gap-1 mt-2">
            {proposals.length === 0 && <span className="dim">{tab === 'open' ? 'Nothing to decide right now.' : 'Nothing was decided yet.'}</span>}
            {proposals.map((proposal) => (
              <button key={proposal.id} type="button" className="row-button" onClick={() => onOpenProposal(proposal)}>
                <span className="row-button__head">
                  <span>{proposal.name}</span>
                  <span className="accent">{PHASE_LABELS[phaseOf(proposal, dao)] ?? proposal.state}</span>
                </span>
                <span>#{proposal.id} by {handle(proposal.creator)}</span>
              </button>
            ))}
          </div>
        </Collapsible>

        <Collapsible title="Rules" storageKey="okinoko_dao_properties">
          <Facts
            rows={[
              ['Voting', dao.isStakeWeighted ? 'More stake counts more' : 'One vote per member'],
              [dao.isStakeWeighted ? 'Stake to join' : 'Fee to join', dao.stakeMin > 0 ? `${dao.isStakeWeighted ? 'at least ' : ''}${formatCoins(dao.stakeMin, dao.asset)}` : 'free'],
              ['Must take part', `${dao.quorum}% of the members`],
              ['Must agree', `${dao.threshold}% of all ${dao.isStakeWeighted ? 'stake' : 'members'}`],
              ['Voting time', `at least ${formatHours(dao.proposalDuration)}`],
              ['Wait before it runs', dao.executionDelay > 0 ? formatHours(dao.executionDelay) : 'none'],
              ['Who can propose', dao.membersOnly ? 'members' : 'everyone'],
              ['A proposal costs', dao.proposalCost > 0 ? formatCoins(dao.proposalCost, dao.asset) : 'nothing'],
            ]}
          />
        </Collapsible>
      </DetailColumns>

      <Collapsible title="Treasury" storageKey="okinoko_dao_treasury">
        <div className="flex between gap-2 wrap">
          <span className="bright">{formatTreasury(dao.treasury) ?? 'Empty'}</span>
          {dao.isMember && <Button small disabled={Boolean(busy)} onClick={openFunds}>{busy === 'project_funds' ? 'Sending...' : 'Add money'}</Button>}
        </div>
      </Collapsible>

      <Collapsible title={`Members (${dao.members.length})`} storageKey="okinoko_dao_members">
        <div className="chips">
          {dao.members.map(({ account, stake }) => (
            <span key={account} className="chip">{handle(account)}{stake > 0 && ` ${formatCoins(stake, dao.asset)}`}</span>
          ))}
        </div>
      </Collapsible>
    </DetailView>
  )
}

function AddFunds({ dao, onSend }) {
  const { spendable } = useAccountBalances()
  const [amount, setAmount] = useState('')
  const [asset, setAsset] = useState(dao.asset === 'hbd_savings' ? dao.asset : dao.asset.toUpperCase())
  const [toStake, setToStake] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const usedAsset = toStake ? dao.asset : asset.toLowerCase()

  const send = async () => {
    setIsBusy(true)
    await onSend({ amount, asset: usedAsset, toStake })
    setIsBusy(false)
  }

  return (
    <div className="form">
      {dao.isStakeWeighted && <ModeSwitch off="To the treasury" on="To my stake" checked={toStake} onChange={setToStake} />}
      <p className="dim m-0">
        {toStake ? 'Your stake gives you more weight in votes. It is paid back when you leave.' : 'This money belongs to the DAO. Only a proposal can pay it out.'}
      </p>
      <AssetAmountInput
        amount={amount}
        onAmountChange={setAmount}
        asset={usedAsset === 'hbd_savings' ? usedAsset : usedAsset.toUpperCase()}
        onAssetChange={setAsset}
        balances={spendable}
        hideAssetDropdown={toStake}
      />
      <Button variant="primary" block disabled={isBusy || !(amount > 0) || amount > spendable[usedAsset]} onClick={send}>
        {isBusy ? 'Sending...' : 'Send'}
      </Button>
    </div>
  )
}
