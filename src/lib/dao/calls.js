/** The DAO calls that need no form. Each returns { action, payload, intents }. */
const pay = (amount, asset) =>
  amount > 0 ? [{ type: 'transfer.allow', args: { limit: Number(amount).toFixed(3), token: asset.toLowerCase() } }] : []

export const joinDao = (dao) => ({ action: 'project_join', payload: String(dao.id), intents: pay(dao.stakeMin, dao.asset) })

/** The first call starts the waiting time, a second one after it pays the stake back. */
export const leaveDao = (dao) => ({ action: 'project_leave', payload: String(dao.id), intents: [] })

export const addFunds = (dao, { amount, asset, toStake }) => ({
  action: 'project_funds',
  payload: `${dao.id}|${toStake}`,
  intents: pay(amount, asset),
})

export const vote = (proposal, option) => ({ action: 'proposals_vote', payload: `${proposal.id}|${option}`, intents: [] })
export const countVotes = (proposal) => ({ action: 'proposal_tally', payload: String(proposal.id), intents: [] })
export const executeProposal = (proposal) => ({ action: 'proposal_execute', payload: String(proposal.id), intents: [] })
export const cancelProposal = (proposal) => ({ action: 'proposal_cancel', payload: String(proposal.id), intents: [] })
