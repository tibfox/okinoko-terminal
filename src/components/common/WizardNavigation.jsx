import Button from '../ui/Button.jsx'

export default function WizardNavigation({
  onPrev,
  onNext,
  canGoForward = true,
  isFirstStep = false,
  isLastStep = false,
  submitLabel = 'Create',
  isSubmitting = false,
  validationIssues = [],
}) {
  const isBlocked = !canGoForward || isSubmitting

  return (
    <div className="col gap-2">
      {isBlocked && !isSubmitting && (
        <div className="dim small">
          {validationIssues.length > 0
            ? `Still needed: ${validationIssues.map((issue) => issue.param).join(', ')}`
            : 'Please complete all required fields.'}
        </div>
      )}
      <div className="flex between gap-2">
        {isFirstStep ? <span /> : <Button onClick={onPrev} disabled={isSubmitting}>&lt; Back</Button>}
        <Button variant={isLastStep ? 'primary' : 'default'} onClick={onNext} disabled={isBlocked}>
          {isSubmitting ? 'Processing...' : isLastStep ? submitLabel : 'Next >'}
        </Button>
      </div>
    </div>
  )
}
