import { useMemo } from 'preact/hooks'
import { bySortIndex, paramEntry, readParam } from '../../lib/call/fields.js'
import WizardContainer from '../common/WizardContainer.jsx'
import { Collapsible } from '../ui/Collapsible.jsx'
import FormField from '../ui/FormField.jsx'
import Notice from '../ui/Notice.jsx'
import { NumberParam } from './fields/basic.jsx'
import ParamField, { isProjectParam } from './fields/ParamField.jsx'
import useDaoProjects from './useDaoProjects.js'
import useProposalForm, { PROPOSAL_ACTIONS } from './useProposalForm.js'

const isRequired = (p) => p.mandatory || p.displayAsMandatory

/** The inputs for one contract function: a plain form, or a wizard when the function defines steps. */
export default function ExecuteForm({ user, contract, fn, params, setParams, pending, issues, ticket, onSend }) {
  const usesProjects = Boolean(fn?.parameters?.some(isProjectParam))
  const projects = useDaoProjects(usesProjects, user)
  const proposal = useProposalForm(fn, params, setParams, projects)
  const parameters = useMemo(() => [...(fn?.parameters ?? [])].sort(bySortIndex), [fn])
  const visible = parameters.filter(proposal.showsParam)

  const renderParam = (p) => (
    <FormField key={p.name} hintText={p.hintText}>
      <ParamField
        p={p}
        fn={fn}
        params={params}
        value={readParam(params, p)}
        onChange={(value) => setParams((prev) => ({ ...prev, ...paramEntry(p, value) }))}
        user={user}
        ticket={ticket}
        projects={projects}
        isCustom={proposal.hasOwnAnswers}
        onCustomChange={proposal.setHasOwnAnswers}
      />
    </FormField>
  )

  if (fn?.wizardEnabled && fn.wizardSteps?.length) {
    return (
      <WizardContainer
        steps={fn.wizardSteps.filter(proposal.showsStep)}
        params={params}
        parameters={visible}
        renderField={renderParam}
        renderStepHeader={(step) => step.id === 'actions' && <ActionPicker {...proposal} />}
        validateStep={(stepId) => {
          const stepIssues = proposal.issuesOfStep(stepId)
          return { valid: stepIssues.length === 0, issues: stepIssues }
        }}
        onComplete={onSend}
        isSubmitting={pending}
        submitLabel={fn.friendlyName?.includes('Create') ? 'Create' : 'Submit'}
      />
    )
  }

  const optional = visible.filter((p) => !isRequired(p))
  return (
    <div className="form scroll h-full">
      <h2 className="heading">{fn?.friendlyName || fn?.name}</h2>
      <span className="dim">{contract?.name}</span>
      {fn?.hintText && <p className="dim m-0">{fn.hintText}</p>}

      {visible.filter(isRequired).map(renderParam)}
      {parameters.length === 0 && <p>Nothing to fill in here.</p>}

      <Collapsible title="More options" defaultCollapsed>
        <div className="form">
          {optional.map(renderParam)}
          <RcLimit value={params?.rcLimit} onChange={(rcLimit) => setParams((prev) => ({ ...prev, rcLimit }))} />
        </div>
      </Collapsible>

      {issues.length > 0 && (
        <Notice tone="dim">
          Still to do:
          <ul className="issues">
            {issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        </Notice>
      )}
    </div>
  )
}

/** Normally found by simulating the call; a number overrides that. */
function RcLimit({ value, onChange }) {
  return (
    <FormField hintText="RC is the budget for actions on Magi. The right limit is found automatically. Only enter a number if you want to set it yourself.">
      <NumberParam p={{ min: 100, max: 100000 }} label="RC limit (automatic)" decimals={0} value={value} onChange={onChange} />
    </FormField>
  )
}

function ActionPicker({ actions, toggleAction }) {
  return (
    <div className="flex wrap gap-3">
      {Object.entries(PROPOSAL_ACTIONS).map(([name, label]) => (
        <label key={name} className="flex-inline gap-1 pointer">
          <input type="checkbox" checked={actions.includes(name)} onChange={() => toggleAction(name)} />
          {label}
        </label>
      ))}
    </div>
  )
}
