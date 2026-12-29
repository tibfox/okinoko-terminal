import Notice from '../ui/Notice.jsx'

export default function ResumedTransactionBanner({ tx }) {
  if (!tx) return null
  return (
    <Notice tone="ok">
      Resumed transaction: <b>{tx.fnName}</b> on <b>{tx.contractId}</b>
    </Notice>
  )
}
