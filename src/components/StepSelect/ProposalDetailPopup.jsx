import { useMemo } from 'preact/hooks'
import { gql, useQuery } from '@urql/preact'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faVoteYea, faCalculator, faPlay, faLink } from '@fortawesome/free-solid-svg-icons'
import Button from '../ui/Button.jsx'
import CopyUrlButton from '../common/CopyUrlButton.jsx'
import { formatUTC } from '../../lib/friendlyDates.js'
import { Collapsible } from '../ui/Collapsible.jsx'
import { DetailColumns, DetailHead, DetailView, Facts, PieStat } from './DetailView.jsx'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'

const PROPOSAL_DETAIL_QUERY = gql`
  query ProposalDetail($proposalId: numeric!) {
    proposal: okinoko_dao_proposal_overview(where: { proposal_id: { _eq: $proposalId } }) {
      proposal_id
      project_id
      name
      description
      metadata
      url
      options
      payouts
      outcome_meta
      duration_hours
      is_poll
      created_by
      state
      state_block
      ready_at
      ready_block
      result
      result_block
      member
      member_active
      last_action
      active_members
      members
    }
    created: okinoko_dao_proposal_created_events(
      where: { proposal_id: { _eq: $proposalId } }
      order_by: { indexer_ts: desc }
      limit: 1
    ) {
      indexer_ts
      indexer_block_height
    }
    votes: okinoko_dao_votes_view(where: { proposal_id: { _eq: $proposalId } }) {
      voter
      weight
      choices
    }
  }
`

const DAO_SETTINGS_QUERY = gql`
  query DaoSettings($projectId: numeric!) {
    dao: okinoko_dao_project_created_events(where: { project_id: { _eq: $projectId } }) {
      threshold_percent
      quorum_percent
      voting_system
    }
  }
`

export default function ProposalDetailPopup({ proposal, isMember, onVote, onTally, onExecute }) {
  const proposalId = proposal?.proposal_id
  const projectId = proposal?.project_id
  const numericProposalId = Number(proposalId)
  const numericProjectId = Number(projectId)
  const hasProposalId = proposalId !== undefined && proposalId !== null && !Number.isNaN(numericProposalId)
  const hasProjectId = projectId !== undefined && projectId !== null && !Number.isNaN(numericProjectId)
  if (!hasProposalId) {
    console.warn('[ProposalDetailPopup] Missing proposal_id in payload', proposal)
  }
  const [{ data, fetching, error }] = useQuery({
    query: PROPOSAL_DETAIL_QUERY,
    variables: { proposalId: numericProposalId },
    pause: !hasProposalId,
    requestPolicy: 'network-only',
  })

  const detail = data?.proposal?.[0] || proposal || {}
  const votes = data?.votes || []
  const detailProjectId = Number(detail?.project_id)

  // Fetch DAO settings for threshold/quorum
  const [{ data: daoData }] = useQuery({
    query: DAO_SETTINGS_QUERY,
    variables: { projectId: hasProjectId ? numericProjectId : detailProjectId },
    pause: !hasProjectId && !Number.isFinite(detailProjectId),
    requestPolicy: 'cache-first',
  })
  const daoSettings = daoData?.dao?.[0] || {}

  const createdEvent = data?.created?.[0]
  const createdAt = createdEvent?.indexer_ts ? new Date(createdEvent.indexer_ts) : null
  const durationHours = Number(detail?.duration_hours)
  const deadline = useMemo(() => {
    if (!createdAt || !Number.isFinite(durationHours)) return null
    return new Date(createdAt.getTime() + durationHours * 60 * 60 * 1000)
  }, [createdAt, durationHours])
  const tallyLocked = deadline ? Date.now() < deadline.getTime() : false
  const votingEnded = deadline ? Date.now() >= deadline.getTime() : false
  const hasResult = detail?.result !== null && detail?.result !== undefined && detail?.result !== ''
  const stateLower = (detail?.state || '').toLowerCase()
  const alreadyTallied = hasResult ||
    stateLower === 'passed' ||
    stateLower === 'failed' ||
    stateLower === 'approved' ||
    stateLower === 'rejected' ||
    stateLower === 'executed'
  const executionReady =
    hasResult ||
    votingEnded ||
    stateLower === 'ready' ||
    stateLower === 'passed' ||
    stateLower === 'approved' ||
    stateLower === 'completed'
  const alreadyExecuted = stateLower === 'executed'
  const canExecute = detail?.is_poll === false && !alreadyExecuted

  // Voting statistics
  const votingStats = useMemo(() => {
    const activeMembers = Number(detail?.active_members) || 1 // Default to 1 to avoid division by zero
    const totalMembers = Number(detail?.members) || activeMembers
    const thresholdPercent = Number(daoSettings?.threshold_percent) || 0
    const quorumPercent = Number(daoSettings?.quorum_percent) || 0
    const isStakeWeighted = daoSettings?.voting_system === '1'

    // Count votes and calculate weights
    const voterCount = votes.length
    const totalWeight = votes.reduce((sum, v) => sum + (Number(v.weight) || 1), 0)

    // For democratic voting, quorum is based on voter count / active members
    // For stake-weighted, it would be based on weight ratios
    const quorumCurrent = activeMembers > 0
      ? (voterCount / activeMembers) * 100
      : (voterCount > 0 ? 100 : 0)

    // For DAO voting:
    // - All votes are approval votes (voting = supporting the proposal)
    // - The choice field indicates which payout option is selected (for multi-option proposals)
    // - Threshold = total vote weight as percentage that passes the threshold requirement
    // Since all votes are approval, threshold is always 100% if anyone voted
    const approveWeight = totalWeight

    // Threshold current shows participation reached vs required threshold
    // For DAOs, the threshold is typically about what % of votes need to pass
    // Since voting = approval, if anyone voted, threshold is met
    const thresholdCurrent = voterCount > 0 ? 100 : 0

    return {
      activeMembers: Number(detail?.active_members) || voterCount || 0,
      totalMembers,
      voterCount,
      totalWeight,
      thresholdPercent,
      quorumPercent,
      thresholdCurrent: Math.round(thresholdCurrent * 10) / 10,
      quorumCurrent: Math.round(quorumCurrent * 10) / 10,
      approveWeight,
      isStakeWeighted,
    }
  }, [detail, daoSettings, votes])

  const options = (detail?.options || '')
    .split(';')
    .map((o) => o.trim())
    .filter(Boolean)
  const payouts = (detail?.payouts || '')
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
  const metaEntries = (detail?.outcome_meta || '')
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)

  if (fetching) {
    return <div>Loading proposal…</div>
  }

  const hasDetailId =
    detail?.proposal_id !== undefined &&
    detail?.proposal_id !== null &&
    !Number.isNaN(Number(detail?.proposal_id))

  if (error || !hasDetailId) {
    console.error('[ProposalDetailPopup] Failed to load proposal', { proposalId, error, data })
    return <div className="text">Could not load proposal details.</div>
  }

  const formatDateUtc = (value) => {
    if (value == null) return null
    const date =
      value instanceof Date
        ? value
        : Number.isFinite(value)
          ? new Date(value)
          : new Date(value)
    if (Number.isNaN(date.getTime())) return null
    return formatUTC(date.toISOString())
  }

  const proposalUrl = detail.url
  const pairs = (entries, separator) =>
    entries.map((entry) => {
      const at = separator === ':' ? entry.lastIndexOf(':') : entry.indexOf(separator)
      return at === -1 ? [entry, '—'] : [entry.slice(0, at), entry.slice(at + 1) || '—']
    })

  return (
    <DetailView>
      <DetailHead
        title={detail.name || `Proposal #${detail.proposal_id}`}
        description={detail.description}
        account={detail.created_by}
      >
        {isMember && (
          <Button small variant="primary" disabled={votingEnded || alreadyTallied} onClick={onVote}>
            <FontAwesomeIcon icon={faVoteYea} /> {votingEnded || alreadyTallied ? 'Voting closed' : 'Vote'}
          </Button>
        )}
        {isMember && (
          <Button small disabled={tallyLocked || alreadyTallied} onClick={onTally}>
            <FontAwesomeIcon icon={faCalculator} /> {alreadyTallied ? 'Tallied' : tallyLocked ? 'Tally (locked)' : 'Tally'}
          </Button>
        )}
        {isMember && canExecute && (
          <Button small disabled={!executionReady} onClick={onExecute}>
            <FontAwesomeIcon icon={faPlay} /> {executionReady ? 'Execute' : 'Execute (wait)'}
          </Button>
        )}
        {proposalUrl && (
          <Button small onClick={() => window.open(proposalUrl, '_blank', 'noopener')}>
            <FontAwesomeIcon icon={faLink} /> Open Proposal URL
          </Button>
        )}
        <CopyUrlButton type={DEEP_LINK_TYPES.PROPOSAL} id={detail.proposal_id} />
      </DetailHead>

      <DetailColumns>
        <Collapsible title="Details">
          <Facts
            rows={[
              ['Created', createdAt ? formatDateUtc(createdAt) : 'n/a'],
              [
                'Duration',
                `${Number.isFinite(durationHours) ? `${durationHours}h` : 'n/a'}${deadline ? ` (ends ${formatDateUtc(deadline)})` : ''}`,
              ],
              ['State', detail.result?.toUpperCase() || detail.state || 'pending'],
              ['Metadata', detail.metadata || '—'],
            ]}
          />
        </Collapsible>

        {detail.is_poll ? (
          <Collapsible title="Poll Options">
            {options.length > 0 ? (
              options.map((option, idx) => <div key={idx}>{idx + 1}. {option}</div>)
            ) : (
              <span className="dim">No options provided.</span>
            )}
          </Collapsible>
        ) : (
          <Collapsible title="Payouts">
            {payouts.length > 0 ? <PairTable pairs={pairs(payouts, ':')} /> : <span className="dim">No payouts listed.</span>}
          </Collapsible>
        )}
      </DetailColumns>

      {!detail.is_poll && metaEntries.length > 0 && (
        <Collapsible title="Outcome Meta">
          <PairTable pairs={pairs(metaEntries, '=')} />
        </Collapsible>
      )}

      <Collapsible title="Votes">
        <div className="people">
          <PieStat
            label="Quorum"
            current={votingStats.quorumCurrent}
            required={votingStats.quorumPercent}
            note={`${votingStats.voterCount} / ${votingStats.activeMembers} voted`}
          />
          <PieStat
            label="Threshold"
            current={votingStats.thresholdCurrent}
            required={votingStats.thresholdPercent}
            note={
              votingStats.isStakeWeighted
                ? `Weight: ${votingStats.approveWeight.toFixed(3)}`
                : `${votingStats.voterCount} vote${votingStats.voterCount !== 1 ? 's' : ''}`
            }
          />
        </div>
      </Collapsible>
    </DetailView>
  )
}

// the same target can be listed twice, so rows are keyed by position
const PairTable = ({ pairs }) => (
  <table className="kv">
    <tbody>
      {pairs.map(([left, right], idx) => (
        <tr key={idx}>
          <th scope="row">{left}</th>
          <td>{right}</td>
        </tr>
      ))}
    </tbody>
  </table>
)
