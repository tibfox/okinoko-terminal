/** Numbered steps: a list beside the form, or a row above it where space is short. */
export default function WizardProgress({ steps = [], currentIndex = 0, visitedSteps, isStepValid, onStepClick }) {
  return (
    <ol className="wizard__steps">
      {steps.map((step, index) => {
        const isDone = index < currentIndex && visitedSteps.has(index) && isStepValid?.(step.id)
        const canOpen = visitedSteps.has(index) || index < currentIndex
        return (
          <li key={step.id}>
            <button
              type="button"
              className="wizard__step"
              aria-current={index === currentIndex ? 'step' : undefined}
              aria-label={step.title}
              title={step.title}
              disabled={!canOpen}
              onClick={() => onStepClick?.(index)}
            >
              <span>[{isDone ? 'x' : index + 1}]</span>
              <span className="wizard__step-name">{step.title}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
