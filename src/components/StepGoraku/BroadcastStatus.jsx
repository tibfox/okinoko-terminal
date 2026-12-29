import Notice from '../ui/Notice.jsx'

/** What the popups say under their button: waiting for the phone, or what failed. */
export default function BroadcastStatus({ error, needsApproval }) {
  if (needsApproval) return <Notice tone="warn">Please accept the transaction in HiveAuth</Notice>
  return <Notice>{error}</Notice>
}
