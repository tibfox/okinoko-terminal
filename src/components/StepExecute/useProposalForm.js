import { useEffect, useState } from 'preact/hooks'
import { findParam, isBlank, isTrue, paramEntry, readParam } from '../../lib/call/fields.js'
import { contractCall, pollOptions } from '../../lib/call/formats.js'

/** What a proposal can do once it has passed. Each is a parameter of its own. */
export const PROPOSAL_ACTIONS = { payouts: 'Treasury payouts', icc: 'Call a contract', meta: 'Change the DAO' }

const isFilled = (name, value) => {
  if (name !== 'icc') return !isBlank(value)
  const { contract, action } = contractCall.parse(value)
  return Boolean(contract && action)
}

/**
 * The parts of the proposal form that depend on each other: the DAO sets the
 * cost, and a proposal is either a poll with answers or has actions.
 */
export default function useProposalForm(fn, params, setParams, daos) {
  const isProposal = fn?.name === 'proposal_create'
  const read = (name) => readParam(params, findParam(fn, name))
  const isPoll = isProposal && isTrue(read('forcePoll'))
  const projectId = isProposal ? read('projectId') : undefined

  const dao = daos.find(({ id }) => id === Number(projectId))

  const [hasOwnAnswers, setHasOwnAnswers] = useState(() => isProposal && !isBlank(read('options')))
  const [actions, setActions] = useState(() => Object.keys(PROPOSAL_ACTIONS).filter((name) => isProposal && !isBlank(read(name))))

  const set = (values) =>
    setParams((prev) => Object.assign({ ...prev }, ...Object.entries(values).map(([name, value]) => paramEntry(findParam(fn, name), value))))
  const clear = (names) => set(Object.fromEntries(names.map((name) => [name, ''])))

  useEffect(() => {
    if (!isProposal || isBlank(projectId)) return
    set({ vscIntent: dao ? { amount: dao.proposalCost.toFixed(3), asset: dao.asset.toUpperCase() } : { amount: '', asset: 'HIVE' } })
  }, [isProposal, projectId, dao?.proposalCost, dao?.asset])

  // Nothing that is not on the screen may be sent along.
  useEffect(() => {
    if (!isProposal) return
    if (isPoll) {
      clear(Object.keys(PROPOSAL_ACTIONS))
      setActions([])
    }
    if (!isPoll || !hasOwnAnswers) clear(['options'])
  }, [isProposal, isPoll, hasOwnAnswers])

  const toggleAction = (name) => {
    const isOn = actions.includes(name)
    setActions((prev) => (isOn ? prev.filter((other) => other !== name) : [...prev, name]))
    if (isOn) clear([name])
  }

  const issuesOfStep = (stepId) => {
    if (stepId === 'answers' && hasOwnAnswers) {
      const answers = pollOptions.parse(read('options'))
      if (answers.length < 2) return ['Add at least 2 answers.']
      if (pollOptions.hasDuplicates(answers)) return ['The answers must be different.']
    }
    if (stepId === 'actions') {
      if (!actions.length) return ['Select at least one action.']
      const issues = actions.filter((name) => !isFilled(name, read(name))).map((name) => `"${PROPOSAL_ACTIONS[name]}" is not filled in yet.`)
      if (/[;|]/.test(contractCall.parse(read('icc')).payload)) issues.push('The payload of the contract call cannot contain ; or |')
      return issues
    }
    return []
  }

  return {
    actions,
    toggleAction,
    hasOwnAnswers,
    setHasOwnAnswers,
    issuesOfStep,
    showsStep: ({ id }) => !isProposal || (id === 'answers' ? isPoll : id === 'actions' ? !isPoll : true),
    showsParam: ({ payloadName }) => {
      if (!isProposal) return true
      if (payloadName === 'options') return isPoll
      return !(payloadName in PROPOSAL_ACTIONS) || actions.includes(payloadName)
    },
  }
}
