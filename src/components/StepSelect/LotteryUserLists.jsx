import { useMemo, useState, useContext, useCallback, useEffect, useRef } from 'preact/hooks'
import { gql, useQuery } from '@urql/preact'
import Button from '../ui/Button.jsx'
import Group from '../ui/Group.jsx'
import InfoCard from '../ui/InfoCard.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import { PopupContext } from '../../popup/context.js'
import LotteryDetailPopup from './LotteryDetailPopup.jsx'
import { DEEP_LINK_TYPES, updateUrlToDeepLink, resetUrlFromDeepLink } from '../../hooks/useDeepLink.js'

const LOTTERY_VSC_ID = 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7'

const LOTTERY_USER_QUERY = gql`
  query LotteryUserLists($user: String!) {
    metadata: oki_lottery_v2_current_metadata {
      id
      metadata
    }
    activeLotteries: oki_lottery_v2_current_state(
      where: { is_executed: { _eq: false } }
      order_by: { deadline: asc }
    ) {
      id
      name
      creator
      ticket_price
      asset
      burn_percent
      donation_account
      donation_percent
      deadline
      total_tickets_sold
      unique_participants
      created_at
      winner_count
      winner_shares
      is_executed
      winners
      winner_amounts
    }
    closedLotteries: oki_lottery_v2_current_state(
      where: { is_executed: { _eq: true } }
      order_by: { deadline: desc }
    ) {
      id
      name
      creator
      ticket_price
      asset
      burn_percent
      donation_account
      donation_percent
      deadline
      total_tickets_sold
      unique_participants
      created_at
      winner_count
      winner_shares
      is_executed
      winners
      winner_amounts
    }
    userParticipations: oki_lottery_v2_participant_summary(
      where: { participant: { _eq: $user } }
      order_by: { indexer_block_height: desc }
    ) {
      lottery_id
      lottery_name
      tickets
      paid
      asset
      is_winner
      win_amount
      indexer_ts
    }
  }
`

const useCountdown = (unixTimestamp) => {
  const [countdown, setCountdown] = useState('')

  useEffect(() => {
    const updateCountdown = () => {
      const date = new Date(unixTimestamp * 1000)
      const now = Date.now()
      const diff = date.getTime() - now

      if (diff < 0) {
        setCountdown('Expired')
        return
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diff % (1000 * 60)) / 1000)

      if (days > 0) {
        setCountdown(`${days}d ${hours}h ${minutes}m`)
      } else if (hours > 0) {
        setCountdown(`${hours}h ${minutes}m ${seconds}s`)
      } else if (minutes > 0) {
        setCountdown(`${minutes}m ${seconds}s`)
      } else {
        setCountdown(`${seconds}s`)
      }
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)

    return () => clearInterval(interval)
  }, [unixTimestamp])

  return countdown
}

const isDeadlinePassed = (deadline) => deadline * 1000 < Date.now()

// Cookie helpers for lottery group collapse state
const getLotteryGroupCollapseFromCookie = () => {
  if (typeof document === 'undefined') return { spotlight: false, creator: false, joined: false, other: false }
  const match = (document.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('lotteryGroupCollapse='))
  if (!match) return { spotlight: false, creator: false, joined: false, other: false }
  try {
    return JSON.parse(decodeURIComponent(match.split('=')[1] || '{}'))
  } catch {
    return { spotlight: false, creator: false, joined: false, other: false }
  }
}

// Helper to check if a lottery qualifies for spotlight
const isSpotlightLottery = (lottery, hasJoined) => {
  if (hasJoined) return false

  const now = Date.now()
  const deadlineMs = lottery.deadline * 1000
  const createdAtMs = lottery.created_at * 1000
  const totalDuration = deadlineMs - createdAtMs
  const timeRemaining = deadlineMs - now
  const timeElapsed = now - createdAtMs

  // Max 7 days in ms
  const maxDays = 7 * 24 * 60 * 60 * 1000

  // New lottery: less than 20% of time elapsed (80% remaining), but max 7 days since creation
  const isNew = timeElapsed <= Math.min(totalDuration * 0.2, maxDays)

  // Ending soon: less than 10% of time remaining, but max 7 days remaining
  const isEndingSoon = timeRemaining > 0 && timeRemaining <= Math.min(totalDuration * 0.1, maxDays)

  return isNew || isEndingSoon
}

export default function LotteryUserLists({
  user,
  onCreateLottery,
  setParams,
  setFnName,
  setStep,
  setContractId,
  deepLink,
  clearDeepLink,
}) {
  const [lotteryStatusFilter, setLotteryStatusFilter] = useState('active')
  const [groupCollapse, setGroupCollapse] = useState(getLotteryGroupCollapseFromCookie)
  const popup = useContext(PopupContext)
  const deepLinkHandledRef = useRef(false)

  // Save group collapse state to cookie
  useEffect(() => {
    if (typeof document === 'undefined') return
    document.cookie = `lotteryGroupCollapse=${encodeURIComponent(JSON.stringify(groupCollapse))}; path=/; max-age=${60 * 60 * 24 * 30}`
  }, [groupCollapse])

  const toggleGroupCollapse = useCallback((groupKey) => {
    setGroupCollapse((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }))
  }, [])

  const normalizedUser = (user || '').replace(/^hive:/i, '').toLowerCase()
  const hiveUser = normalizedUser ? `hive:${normalizedUser}` : ''

  const [{ data, fetching, error }] = useQuery({
    query: LOTTERY_USER_QUERY,
    variables: { user: hiveUser },
    requestPolicy: 'network-only',
  })

  const activeLotteries = data?.activeLotteries ?? []
  const closedLotteries = data?.closedLotteries ?? []
  const userParticipations = data?.userParticipations ?? []
  const metadataByLotteryId = useMemo(() => {
    const map = new Map()
    ;(data?.metadata ?? []).forEach((entry) => {
      if (entry?.id === undefined || entry?.id === null) return
      map.set(Number(entry.id), entry?.metadata ?? '')
    })
    return map
  }, [data?.metadata])

  const activeLotteriesWithMetadata = useMemo(
    () =>
      activeLotteries.map((lottery) => ({
        ...lottery,
        metadata: metadataByLotteryId.get(Number(lottery.id)) || '',
      })),
    [activeLotteries, metadataByLotteryId]
  )

  const closedLotteriesWithMetadata = useMemo(
    () =>
      closedLotteries.map((lottery) => ({
        ...lottery,
        metadata: metadataByLotteryId.get(Number(lottery.id)) || '',
      })),
    [closedLotteries, metadataByLotteryId]
  )

  const userTicketsByLottery = useMemo(() => {
    const map = new Map()
    userParticipations.forEach((p) => {
      const existing = map.get(p.lottery_id) || 0
      map.set(p.lottery_id, existing + (p.tickets || 0))
    })
    return map
  }, [userParticipations])

  // All lotteries combined for deep link lookup
  const allLotteries = useMemo(() => {
    return [...activeLotteriesWithMetadata, ...closedLotteriesWithMetadata]
  }, [activeLotteriesWithMetadata, closedLotteriesWithMetadata])

  const openLotteryDetail = useCallback(
    (lottery, { updateUrl = true } = {}) => {
      if (!lottery) return
      // Update URL to show the lottery deep link
      if (updateUrl) {
        updateUrlToDeepLink(DEEP_LINK_TYPES.LOTTERY, lottery.id)
      }
      popup?.openPopup?.({
        title: `Lottery #${lottery.id}`,
        onClose: () => {
          // Reset URL when popup is closed
          resetUrlFromDeepLink(1)
        },
        body: () => (
          <LotteryDetailPopup
            lottery={lottery}
            userTickets={userTicketsByLottery.get(lottery.id) || 0}
            onBuyTickets={() => {
              resetUrlFromDeepLink(1)
              popup?.closePopup?.()
              setContractId?.(LOTTERY_VSC_ID)
              setFnName?.('join_lottery')
              setParams?.((prev) => ({
                ...prev,
                Lottery: lottery.id,
                lotteryId: lottery.id,
              }))
              setStep?.(2)
            }}
            onExecute={() => {
              resetUrlFromDeepLink(1)
              popup?.closePopup?.()
              setContractId?.(LOTTERY_VSC_ID)
              setFnName?.('execute_lottery')
              setParams?.((prev) => ({
                ...prev,
                'Lottery ID': lottery.id,
                lotteryId: lottery.id,
              }))
              setStep?.(2)
            }}
            canExecute={!lottery.is_executed && isDeadlinePassed(lottery.deadline)}
          />
        ),
      })
    },
    [popup, userTicketsByLottery, setContractId, setFnName, setParams, setStep]
  )

  // Handle deep link - auto-open lottery popup when deep link is detected
  useEffect(() => {
    if (!deepLink || deepLink.type !== DEEP_LINK_TYPES.LOTTERY) return
    if (deepLinkHandledRef.current) return
    if (fetching || !data) return

    const lotteryId = Number(deepLink.id)
    if (!Number.isFinite(lotteryId)) {
      clearDeepLink?.(1)
      return
    }

    const lottery = allLotteries.find((l) => Number(l.id) === lotteryId)
    if (lottery) {
      deepLinkHandledRef.current = true
      // Open the popup without updating URL (it's already showing the deep link)
      openLotteryDetail(lottery, { updateUrl: false })
      clearDeepLink?.(1)
    } else {
      // Lottery not found, clear the deep link
      clearDeepLink?.(1)
    }
  }, [deepLink, fetching, data, allLotteries, openLotteryDetail, clearDeepLink])

  const renderEmptyState = (message) => <p className="dim">{message}</p>

  const renderLotteryList = () => {
    if (fetching) return renderEmptyState('Loading active lotteries…')
    if (error) return renderEmptyState('Could not load lotteries right now.')
    const filteredLotteries =
      lotteryStatusFilter === 'closed'
        ? closedLotteriesWithMetadata
        : activeLotteriesWithMetadata
    if (!filteredLotteries.length) {
      return renderEmptyState(lotteryStatusFilter === 'closed' ? 'No closed lotteries yet.' : 'No active lotteries. Create one!')
    }

    // Group lotteries by type
    const joinedLotteryIds = new Set(userParticipations.map((p) => p.lottery_id))

    // Spotlight: new or ending soon lotteries that user hasn't joined
    const spotlightLotteries = filteredLotteries.filter((l) => {
      const creatorName = String(l.creator || '').replace(/^hive:/i, '').toLowerCase()
      const isCreator = creatorName === normalizedUser
      const hasJoined = joinedLotteryIds.has(l.id)
      return !isCreator && isSpotlightLottery(l, hasJoined)
    })
    const spotlightIds = new Set(spotlightLotteries.map((l) => l.id))

    const groupedLotteries = {
      spotlight: spotlightLotteries,
      creator: filteredLotteries.filter((l) => {
        const creatorName = String(l.creator || '').replace(/^hive:/i, '').toLowerCase()
        return creatorName === normalizedUser
      }),
      joined: filteredLotteries.filter((l) => {
        const creatorName = String(l.creator || '').replace(/^hive:/i, '').toLowerCase()
        return creatorName !== normalizedUser && joinedLotteryIds.has(l.id)
      }),
      other: filteredLotteries.filter((l) => {
        const creatorName = String(l.creator || '').replace(/^hive:/i, '').toLowerCase()
        // Exclude spotlight lotteries from "other" to avoid duplicates
        return creatorName !== normalizedUser && !joinedLotteryIds.has(l.id) && !spotlightIds.has(l.id)
      }),
    }

    const groups = [
      { key: 'spotlight', title: 'Spotlight', lotteries: groupedLotteries.spotlight },
      { key: 'creator', title: 'Created by you', lotteries: groupedLotteries.creator },
      { key: 'joined', title: 'Joined lotteries', lotteries: groupedLotteries.joined },
      { key: 'other', title: 'Other lotteries', lotteries: groupedLotteries.other },
    ]

    return groups.map(({ key, title, lotteries }) => (
      <Group
        key={key}
        title={title}
        count={lotteries.length}
        collapsed={groupCollapse[key]}
        onToggle={() => toggleGroupCollapse(key)}
      >
        <div className="cards">
          {lotteries.map((lottery) => (
            <LotteryCard key={lottery.id} lottery={lottery} onClick={() => openLotteryDetail(lottery)} />
          ))}
        </div>
      </Group>
    ))
  }

  return (
    <div className="col gap-3">
      <div className="flex wrap between gap-2">
        <Tabs
          small
          tabs={[
            { id: 'active', label: 'Active' },
            { id: 'closed', label: 'Closed' },
          ]}
          activeTab={lotteryStatusFilter}
          onChange={setLotteryStatusFilter}
        />
        <Button small variant="primary" onClick={() => onCreateLottery?.()}>Host lottery</Button>
      </div>
      {renderLotteryList()}
    </div>
  )
}

function LotteryCard({ lottery, onClick }) {
  const countdown = useCountdown(lottery.deadline)
  const shares = (lottery.winner_shares || '')
    .split(/[;,]/)
    .map((share) => Number(share.trim()))
    .filter((share) => Number.isFinite(share) && share > 0)
  const donation = lottery.donation_account ? Number(lottery.donation_percent) || 0 : 0

  const status = (() => {
    if (lottery.is_executed) return { text: 'Closed', tone: 'dim' }
    if (isDeadlinePassed(lottery.deadline)) return { text: 'Ready to draw!', tone: 'accent' }
    return { text: countdown, tone: 'bright' }
  })()

  return (
    <InfoCard
      title={lottery.name || `Lottery #${lottery.id}`}
      by={lottery.creator}
      facts={[
        ['Winners', lottery.winner_count || shares.length || 1],
        ['Burn', `${Number(lottery.burn_percent) || 0}%`],
        ...(donation > 0 ? [['Donate', `${donation}%`]] : []),
      ]}
      footer={status.text}
      footerTone={status.tone}
      onClick={onClick}
    />
  )
}
