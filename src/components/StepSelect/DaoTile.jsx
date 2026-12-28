import InfoCard from '../ui/InfoCard.jsx'

export default function DaoTile({ dao, memberCount, activeProposalCount, treasuryStr, onClick }) {
  return (
    <InfoCard
      title={dao.name || `DAO #${dao.project_id}`}
      by={dao.created_by}
      facts={[
        ['Members', memberCount],
        ['Active proposals', activeProposalCount],
      ]}
      footer={treasuryStr}
      onClick={onClick}
    />
  )
}
