import { useContext, useEffect, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { DEEP_LINK_TYPES, resetUrlFromDeepLink, updateUrlToDeepLink } from '../../hooks/useDeepLink.js'
import { isOpen, phaseOf } from '../../lib/dao/model.js'
import { notify } from '../../lib/dialog.js'
import { PopupContext } from '../../popup/context.js'
import { useAccountActions } from '../terminal/useAccountActions.jsx'
import Button from '../ui/Button.jsx'
import Group from '../ui/Group.jsx'
import InfoCard from '../ui/InfoCard.jsx'
import Loading from '../ui/Loading.jsx'
import DaoDetail from './DaoDetail.jsx'
import { formatTreasury } from './format.js'
import ProposalPopup from './ProposalPopup.jsx'
import useDaos from './useDaos.js'

const GROUPS = [
  { key: 'mine', title: 'Your DAOs', includes: (dao) => dao.isMember || dao.isOwner },
  { key: 'others', title: 'More DAOs', includes: (dao) => !dao.isMember && !dao.isOwner },
]

/** The DAO contract's page: all DAOs, or the one that is open. */
export default function DaoList({ user, onCreateDao, onCreateProposal, setBackOverride, deepLink, clearDeepLink }) {
  const { user: loggedIn } = useAioha()
  const { openPopup } = useContext(PopupContext)
  const { openDeploy } = useAccountActions()
  const { daos, isLoading, error, reload } = useDaos(user)
  const [openId, setOpenId] = useState(null)
  const [collapsed, setCollapsed] = useState({})
  const open = daos.find((dao) => dao.id === openId)

  const openDao = (dao) => {
    setOpenId(dao.id)
    updateUrlToDeepLink(DEEP_LINK_TYPES.DAO, dao.id)
  }

  const openProposal = (proposal) =>
    openPopup({
      title: `Proposal #${proposal.id}`,
      body: () => <ProposalPopup proposalId={proposal.id} user={user} />,
    })

  // The window's back button first closes the open DAO.
  useEffect(() => {
    setBackOverride(openId === null ? null : () => () => {
      setOpenId(null)
      resetUrlFromDeepLink(1)
    })
    return () => setBackOverride(null)
  }, [openId])

  useEffect(() => {
    if (!deepLink || isLoading) return
    const id = Number(deepLink.id)
    const isProposal = deepLink.type === DEEP_LINK_TYPES.PROPOSAL
    const dao = daos.find((candidate) => (isProposal ? candidate.proposals.some((proposal) => proposal.id === id) : candidate.id === id))
    clearDeepLink(1)
    if (!dao) {
      notify(`This ${isProposal ? 'proposal' : 'DAO'} does not exist on the selected network.`)
      return
    }
    openDao(dao)
    if (isProposal) openProposal({ id })
  }, [deepLink, isLoading])

  if (isLoading) return <Loading>Loading DAOs...</Loading>
  if (error) return <p className="dim">The DAOs could not be loaded.</p>
  if (open) {
    return (
      <DaoDetail
        dao={open}
        user={user}
        onChanged={reload}
        onCreateProposal={() => onCreateProposal(open)}
        onOpenProposal={openProposal}
      />
    )
  }

  return (
    <div className="col gap-3">
      <div className="flex wrap gap-2">
        <Button small variant="primary" onClick={onCreateDao}>Create DAO</Button>
        {loggedIn && <Button small onClick={() => openDeploy({ filterTag: 'dao' })}>Deploy own DAO contract</Button>}
      </div>
      {daos.length === 0 && <p className="dim">No DAOs yet. Create the first one!</p>}
      {GROUPS.map(({ key, title, includes }) => {
        const list = daos.filter(includes)
        return list.length > 0 && (
          <Group
            key={key}
            title={title}
            count={list.length}
            collapsed={collapsed[key]}
            onToggle={() => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))}
          >
            <div className="cards">
              {list.map((dao) => (
                <InfoCard
                  key={dao.id}
                  title={dao.name}
                  by={dao.creator}
                  facts={[
                    ['Members', dao.members.length],
                    ['Open proposals', dao.proposals.filter((proposal) => isOpen(phaseOf(proposal, dao))).length],
                    ['Voting', dao.isStakeWeighted ? 'by stake' : 'one each'],
                  ]}
                  footer={formatTreasury(dao.treasury)}
                  onClick={() => openDao(dao)}
                />
              ))}
            </div>
          </Group>
        )
      })}
    </div>
  )
}
