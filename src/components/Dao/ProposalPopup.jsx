import { DAO_CONTRACT } from '../../data/contracts'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'
import { cancelProposal, countVotes, executeProposal, vote } from '../../lib/dao/calls.js'
import { PHASE_LABELS, phaseOf, tally } from '../../lib/dao/model.js'
import { confirmDialog } from '../../lib/dialog.js'
import ShareButton from '../common/ShareButton.jsx'
import { DetailHead, DetailView, Facts } from '../StepSelect/DetailView.jsx'
import Button from '../ui/Button.jsx'
import { Collapsible } from '../ui/Collapsible.jsx'
import Loading from '../ui/Loading.jsx'
import Meter from '../ui/Meter.jsx'
import Notice from '../ui/Notice.jsx'
import { formatCoins, formatDate, handle } from './format.js'
import useDaoAction from './useDaoAction.js'
import useDaos from './useDaos.js'

const HOUR_MS = 3_600_000

/** What a proposal can change, as described for the form. */
const SETTINGS = Object.fromEntries(
  (DAO_CONTRACT?.functions ?? [])
    .flatMap(({ parameters }) => parameters)
    .flatMap(({ metaOptions = [] }) => metaOptions)
    .map((option) => [option.key, option]),
)

/** What can be done next, in one sentence. */
const nextStep = (phase, proposal, dao) =>
  ({
    voting: `Voting ends ${formatDate(proposal.endsAt)}.`,
    ended: 'Voting is over. Somebody has to start the count now, anyone can.',
    delayed: `It passed. It can run from ${formatDate(proposal.endsAt + dao.executionDelay * HOUR_MS)}.`,
    ready: 'It passed. Somebody has to run it now, anyone can. If it calls another contract, only its creator can.',
  })[phase]

export default function ProposalPopup({ proposalId, user }) {
  const { daos, isLoading, reload } = useDaos(user)
  const { run, busy } = useDaoAction(reload)
  const dao = daos.find((candidate) => candidate.proposals.some(({ id }) => id === proposalId))
  const proposal = dao?.proposals.find(({ id }) => id === proposalId)
  if (isLoading) return <Loading>Loading proposal...</Loading>
  if (!proposal) return <p className="dim">This proposal does not exist.</p>

  const phase = phaseOf(proposal, dao)
  const result = tally(proposal, dao)
  const myVote = proposal.votes.find(({ voter }) => voter === user)
  const canVote = phase === 'voting' && dao.isMember
  const canCancel = proposal.state === 'active' && (proposal.creator === user || dao.isOwner)

  const cancel = async () => {
    if (await confirmDialog(`Do you want to cancel "${proposal.name}"? This cannot be undone.`, { confirmLabel: 'Cancel proposal', cancelLabel: 'Back' })) {
      run(cancelProposal(proposal))
    }
  }

  return (
    <DetailView>
      <DetailHead title={proposal.name} description={proposal.description} account={proposal.creator}>
        {phase === 'ended' && (
          <Button small variant="primary" disabled={Boolean(busy)} onClick={() => run(countVotes(proposal))}>
            {busy === 'proposal_tally' ? 'Counting...' : 'Count the votes'}
          </Button>
        )}
        {phase === 'ready' && (
          <Button small variant="primary" disabled={Boolean(busy)} onClick={() => run(executeProposal(proposal))}>
            {busy === 'proposal_execute' ? 'Running...' : 'Run it'}
          </Button>
        )}
        {proposal.url && <Button small onClick={() => window.open(proposal.url, '_blank', 'noopener')}>Website</Button>}
        <ShareButton type={DEEP_LINK_TYPES.PROPOSAL} id={proposal.id} />
        {canCancel && <Button small variant="quiet" disabled={Boolean(busy)} onClick={cancel}>Cancel proposal</Button>}
      </DetailHead>

      {nextStep(phase, proposal, dao) && <Notice tone="dim">{nextStep(phase, proposal, dao)}</Notice>}

      <Collapsible title={proposal.isPoll ? 'Poll' : 'Vote'}>
        <div className="col gap-3">
          {proposal.options.map((option, index) => (
            <div key={index} className="col gap-1">
              <div className="flex between gap-2">
                <span className={result.leader === index ? 'bright' : undefined}>
                  {option.url ? <a href={option.url} target="_blank" rel="noopener noreferrer">{option.text}</a> : option.text}
                  {myVote?.choices.includes(index) && <span className="accent"> (your vote)</span>}
                </span>
                <span className="flex-inline gap-2">
                  {result.percents[index].toFixed(1)}%
                  {canVote && !myVote?.choices.includes(index) && (
                    <Button small disabled={Boolean(busy)} onClick={() => run(vote(proposal, index))}>
                      {busy === 'proposals_vote' ? '...' : myVote ? 'Vote this instead' : 'Vote'}
                    </Button>
                  )}
                </span>
              </div>
              <Meter percent={result.percents[index]} label={option.text} />
            </div>
          ))}
          <Facts
            rows={[
              ['State', PHASE_LABELS[phase] ?? proposal.state],
              ['Voted', `${result.voters} of ${dao.members.length} members, ${result.votersNeeded} needed`],
              ['Needed to pass', `${dao.threshold}% of all ${dao.isStakeWeighted ? 'stake' : 'members'}`],
              phase === 'voting' && ['If it ended now', result.passes ? 'it would pass' : 'it would not pass'],
            ]}
          />
          {phase === 'voting' && !dao.isMember && <span className="dim">Only members can vote.</span>}
        </div>
      </Collapsible>

      {!proposal.isPoll && (proposal.payouts.length > 0 || proposal.changes.length > 0) && (
        <Collapsible title="If it passes">
          <Facts
            rows={[
              ...proposal.payouts.map(({ receiver, amount, asset }) => [`Pay ${handle(receiver)}`, formatCoins(amount, asset ?? dao.asset)]),
              ...proposal.changes.map(({ key, value }) => [SETTINGS[key]?.label ?? key, SETTINGS[key]?.type === 'none' ? 'yes' : value]),
            ]}
          />
        </Collapsible>
      )}

      <Collapsible title="Details" defaultCollapsed>
        <Facts
          rows={[
            ['DAO', dao.name],
            ['Created', formatDate(proposal.createdAt)],
            ['Voting ends', formatDate(proposal.endsAt)],
            proposal.metadata && ['Metadata', proposal.metadata],
          ]}
        />
      </Collapsible>
    </DetailView>
  )
}
