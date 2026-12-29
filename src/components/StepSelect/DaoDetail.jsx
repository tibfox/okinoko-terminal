import { useState, useContext, useMemo, useCallback } from 'preact/hooks'
import { useQuery } from '@urql/preact'
import { gql } from '@urql/preact'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faLink, faPlus } from '@fortawesome/free-solid-svg-icons'
import Button from '../ui/Button.jsx'
import { Collapsible } from '../ui/Collapsible.jsx'
import Switch from '../ui/Switch.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import AssetAmountInput from '../common/AssetAmountInput.jsx'
import { DetailColumns, DetailHead, DetailView, Facts } from './DetailView.jsx'
import CopyUrlButton from '../common/CopyUrlButton.jsx'
import { isClosedProposal } from './daoHelpers.js'
import { PopupContext } from '../../popup/context.js'
import contractsCfg from '../../data/contracts'
import { notify } from '../../lib/dialog.js'
import useExecuteHandler from '../../lib/useExecuteHandler.js'
import { DAO_VSC_ID } from './daoQueries.js'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'

const PROPOSAL_TABS = [
  { id: 'active', label: 'Active' },
  { id: 'closed', label: 'Closed' },
]

const DAO_DETAIL_QUERY = gql`
  query DaoDetail($projectId: numeric!) {
    project: okinoko_dao_project_overview(where: { project_id: { _eq: $projectId } }) {
      project_id
      name
      description
      created_by
      funds_asset
      proposal_cost
      stake_min_amount
      proposals_members_only
      voting_system
      url
      threshold_percent
      quorum_percent
      proposal_duration_hours
      execution_delay_hours
      leave_cooldown_hours
      member
      active
    }
    proposals: okinoko_dao_proposal_overview(
      where: { project_id: { _eq: $projectId } }
      order_by: { proposal_id: desc }
    ) {
      proposal_id
      name
      state
      result
      ready_at
      created_by
      member
      member_active
      url
    }
    treasury: okinoko_dao_treasury_movements(where: { project_id: { _eq: $projectId } }) {
      direction
      amount
      asset
    }
  }
`

// Add Funds Popup Component
function AddFundsPopup({ projectId, fundsAsset, votingSystem, onClose, onSend, balances = {} }) {
  const [amount, setAmount] = useState('')
  const [asset, setAsset] = useState((fundsAsset || 'HIVE').toUpperCase())
  const [toStake, setToStake] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)

  const isDemocratic = votingSystem !== '1'

  const currentBalance = useMemo(() => {
    if (asset === 'HIVE') return balances.hive || 0
    if (asset === 'hbd_savings') return balances.hbd_savings || 0
    return balances.hbd || 0
  }, [asset, balances])

  const isValidAmount = useMemo(() => {
    if (!amount) return false
    const num = parseFloat(amount)
    return !isNaN(num) && num > 0 && num <= currentBalance
  }, [amount, currentBalance])

  const handleSubmit = async () => {
    if (!isValidAmount || isProcessing || !onSend) return
    setIsProcessing(true)
    try {
      // Build the params for the transaction
      const params = {
        'Project Id': projectId,
        'Add To Stake? (true/false)': isDemocratic ? false : toStake,
        'Deposit amount / asset': { amount, asset },
      }
      const success = await onSend(params)
      if (success) {
        onClose?.()
      }
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="col gap-3" style={{ paddingTop: '8px' }}>
      <AssetAmountInput
        label="Amount"
        amount={amount}
        onAmountChange={setAmount}
        asset={asset}
        onAssetChange={setAsset}
        balances={balances}
      />

      {!isDemocratic && (
        <div className="flex items-center gap-3 mb-4" style={{ padding: '8px 0' }}>
          <span className="text" style={{ opacity: toStake ? 0.5 : 1 }}>
            Treasury
          </span>
          <Switch
            checked={toStake}
            onChange={setToStake}
            beep={false}
          />
          <span className="text" style={{ opacity: toStake ? 1 : 0.5 }}>
            Stake
          </span>
        </div>
      )}

      {isDemocratic && (
        <div className="dim mb-4">
          Democratic DAOs can only add funds to the treasury.
        </div>
      )}

      <Button variant="primary" block onClick={handleSubmit} disabled={!isValidAmount || isProcessing}>
        {isProcessing ? 'Processing...' : 'Send'}
      </Button>
    </div>
  )
}

export default function DaoDetail({
  projectId,
  client,
  onCreateProposal,
  onProposalClick,
  isMember,
  onJoin,
  joinPending,
}) {
  const [proposalFilter, setProposalFilter] = useState('active') // 'active' or 'closed'
  const popup = useContext(PopupContext)

  // Setup for project_funds transaction
  const daoContract = useMemo(
    () => contractsCfg.contracts.find((c) => c.vscId === DAO_VSC_ID),
    []
  )
  const projectFundsFn = useMemo(
    () => daoContract?.functions?.find((f) => f.name === 'project_funds'),
    [daoContract]
  )

  const { handleSend: executeProjectFunds, balances } = useExecuteHandler({
    contract: daoContract,
    fn: projectFundsFn,
    params: {},
    onError: (reason) => reason && notify(reason, { title: 'Not sent' }),
  })

  // Function to open add funds popup
  const openAddFundsPopup = useCallback((dao) => {
    popup?.openPopup?.({
      title: 'Add Funds / Stake',
      width: '520px',
      body: () => (
        <AddFundsPopup
          projectId={dao.project_id ?? projectId}
          fundsAsset={dao.funds_asset}
          votingSystem={dao.voting_system}
          onClose={() => popup?.closePopup?.()}
          onSend={(params) => executeProjectFunds(params)}
          balances={balances}
        />
      ),
    })
  }, [popup, projectId, executeProjectFunds, balances])

  const [{ data: detailData, fetching: detailFetching, error: detailError }] = useQuery({
    query: DAO_DETAIL_QUERY,
    variables: { projectId },
    requestPolicy: 'cache-first',
  })

  if (detailFetching) {
    return (
      <div className="flex items-center gap-2">
        <span>Loading DAO details…</span>
      </div>
    )
  }

  if (detailError || !detailData) {
    return <div className="text">Could not load DAO details.</div>
  }

  const projRows = detailData.project || []
  const base = projRows[0] || {}

  const memberMap = new Map()
  projRows.forEach((r) => {
    if (!r.member) return
    const name = r.member
    const active = r.active
    const existing = memberMap.get(name)
    if (!existing || active) {
      memberMap.set(name, { name, active })
    }
  })
  const creatorName = base.created_by
  if (creatorName && !memberMap.has(creatorName)) {
    memberMap.set(creatorName, { name: creatorName, active: true })
  }
  const members = Array.from(memberMap.values())

  const proposalsMap = new Map()
  ;(detailData.proposals || []).forEach((p) => {
    if (!proposalsMap.has(p.proposal_id)) {
      proposalsMap.set(p.proposal_id, p)
    }
  })
  const proposals = Array.from(proposalsMap.values())
  const treasury = detailData.treasury || []
  const daoUrl = base.url

  const treasuryTotals = treasury.reduce((acc, t) => {
    const key = (t.asset || '').toUpperCase()
    if (!acc[key]) acc[key] = 0
    const amt = Number(t.amount) || 0
    acc[key] += t.direction === 'out' ? -amt : amt
    return acc
  }, {})

  const fundsAsset = (base.funds_asset || 'HIVE').toUpperCase()
  const stakeMin = Number(base.stake_min_amount) || 0
  const joinPrice = stakeMin > 0 ? ` (${base.voting_system === '1' ? '≥' : ''}${stakeMin} ${fundsAsset})` : ''
  const shownProposals = proposals.filter((p) => isClosedProposal(p) === (proposalFilter === 'closed'))
  const funds = Object.entries(treasuryTotals).map(([asset, amount]) => `${amount.toFixed(3)} ${asset}`)

  return (
    <DetailView>
      <DetailHead title={base.name || `DAO #${projectId}`} description={base.description} account={base.created_by}>
        {!isMember && onJoin && (
          <Button small variant="primary" disabled={joinPending} onClick={() => onJoin(base)}>
            {joinPending ? 'Joining…' : `Join DAO${joinPrice}`}
          </Button>
        )}
        {onCreateProposal && (isMember || base.proposals_members_only === false) && (
          <Button small variant="primary" onClick={() => onCreateProposal(projectId, base)}>
            <FontAwesomeIcon icon={faPlus} /> Create Proposal
          </Button>
        )}
        {daoUrl && (
          <Button small onClick={() => window.open(daoUrl, '_blank', 'noopener')}>
            <FontAwesomeIcon icon={faLink} /> Open DAO URL
          </Button>
        )}
        <CopyUrlButton type={DEEP_LINK_TYPES.DAO} id={projectId} />
      </DetailHead>

      <Collapsible title="Treasury" storageKey="okinoko_dao_treasury">
        <div className="flex items-center between gap-2 wrap">
          <span className="bright">{funds.join(' · ') || 'No treasury movements yet.'}</span>
          {isMember && (
            <Button small onClick={() => openAddFundsPopup(base)}>
              <FontAwesomeIcon icon={faPlus} /> Add Funds / Stake
            </Button>
          )}
        </div>
      </Collapsible>

      <DetailColumns>
        <Collapsible title="Properties" storageKey="okinoko_dao_properties">
          <Facts
            rows={[
              ['Voting', base.voting_system === '1' ? 'Stake-weighted' : 'Democratic'],
              ['Minimum Stake / Fee', `${base.stake_min_amount ?? '?'} ${fundsAsset}`],
              ['Proposal Cost', `${base.proposal_cost ?? '?'} ${fundsAsset}`],
              ['Threshold', `${base.threshold_percent ?? '?'}%`],
              ['Quorum', `${base.quorum_percent ?? '?'}%`],
            ]}
          />
        </Collapsible>

        <Collapsible title={`Proposals (${base.proposals_members_only === false ? 'Public' : 'Members only'})`}>
          <Tabs small tabs={PROPOSAL_TABS} activeTab={proposalFilter} onChange={setProposalFilter} />
          <div className="col gap-1 mt-2">
            {shownProposals.length === 0 && (
              <span className="dim">No {proposals.length === 0 ? '' : `${proposalFilter} `}proposals yet.</span>
            )}
            {shownProposals.map((p) => (
              <button key={p.proposal_id} type="button" className="row-button" onClick={() => onProposalClick?.(p)}>
                <span className="row-button__head">
                  <span>{p.name || `Proposal #${p.proposal_id}`}</span>
                  <span className="accent upper">{p.result || p.state || 'pending'}</span>
                </span>
                <span>#{p.proposal_id} · by {p.created_by || 'n/a'}</span>
              </button>
            ))}
          </div>
        </Collapsible>
      </DetailColumns>

      <Collapsible title={`Members (${members.length})`} defaultCollapsed storageKey="okinoko_dao_members">
        {members.length === 0 ? (
          <span className="dim">No members listed.</span>
        ) : (
          <div className="chips">
            {members.map((m) => (
              <span key={m.name} className={`chip ${m.active ? '' : 'chip--off'}`}>
                {m.name} {m.active ? '' : '(former)'}
              </span>
            ))}
          </div>
        )}
      </Collapsible>
    </DetailView>
  )
}
