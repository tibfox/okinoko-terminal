import { useState, useEffect } from 'preact/hooks'
import { gql, useQuery } from '@urql/preact'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowUpRightFromSquare, faTicket, faTrophy } from '@fortawesome/free-solid-svg-icons'
import Button from '../ui/Button.jsx'
import { Collapsible } from '../ui/Collapsible.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import { DetailColumns, DetailHead, DetailView, Facts, Person, PieWithLegend } from './DetailView.jsx'
import GamblingInfoIcon from '../common/GamblingInfoIcon.jsx'
import CopyUrlButton from '../common/CopyUrlButton.jsx'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'
import { getAssetSymbolsFromCookie } from '../terminal/providers/NetworkTypeProvider.jsx'

const CHART_TABS = [
  { id: 'prize', label: 'Prize Split' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'buyers', label: 'Buyers' },
]

const LOTTERY_PARTICIPANTS_QUERY = gql`
  query LotteryParticipants($lotteryId: numeric!) {
    oki_lottery_v2_participant_summary(
      where: { lottery_id: { _eq: $lotteryId } }
      order_by: { tickets: desc }
    ) {
      participant
      tickets
    }
  }
`

const formatDeadline = (unixTimestamp) => {
  const date = new Date(unixTimestamp * 1000)
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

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

const formatAsset = (asset) => {
  const assetSymbols = getAssetSymbolsFromCookie()
  const normalized = (asset || 'HIVE').toUpperCase()
  if (normalized === 'HBD' || normalized === 'TBD') return assetSymbols.HBD
  return assetSymbols.HIVE
}

const parseLotteryMeta = (raw) => {
  const parts = String(raw || '').split('###')
  return {
    lotteryPostUrl: parts[0] || '',
    donationPostUrl: parts[1] || '',
    additionalDescription: parts.slice(2).join('###') || '',
  }
}

const formatParticipant = (participant) => {
  const name = String(participant || '').replace(/^hive:/i, '')
  return name ? `@${name}` : 'Unknown'
}

const OutsideLink = ({ href, children }) => (
  <a className="btn btn--small" href={href} target="_blank" rel="noreferrer">
    <FontAwesomeIcon icon={faArrowUpRightFromSquare} /> {children}
  </a>
)

export default function LotteryDetailPopup({
  lottery,
  userTickets = 0,
  onBuyTickets,
  onExecute,
  canExecute = false,
}) {
  if (!lottery) return null

  const [activeChart, setActiveChart] = useState('prize')

  const countdown = useCountdown(lottery.deadline)
  const totalPot = (lottery.total_tickets_sold || 0) * (lottery.ticket_price || 0)
  const burnPercent = Number(lottery.burn_percent) || 0
  const donationPercent =
    lottery.donation_account && lottery.donation_percent > 0 ? Number(lottery.donation_percent) || 0 : 0
  const burnAmount = totalPot * (burnPercent / 100)
  const donationAmount = donationPercent > 0 ? totalPot * (donationPercent / 100) : 0
  const prizePool = totalPot - burnAmount - donationAmount
  const prizePoolPercent = Math.max(0, 100 - burnPercent - donationPercent)
  const donationName = String(lottery.donation_account || '').replace(/^hive:/i, '')
  const metaParts = parseLotteryMeta(lottery.metadata)
  const lotteryPostUrl = metaParts.lotteryPostUrl
  const donationPostUrl = metaParts.donationPostUrl
  const description = metaParts.additionalDescription
  const lotteryId = Number(lottery.id)
  const [{ data: participantData }] = useQuery({
    query: LOTTERY_PARTICIPANTS_QUERY,
    variables: { lotteryId },
    pause: !Number.isFinite(lotteryId),
  })

  // Parse winner shares
  const shares = (lottery.winner_shares || '')
    .split(/[;,]/)
    .map((s) => parseFloat(s.trim()))
    .filter((n) => !isNaN(n) && n > 0)
  const withAmount = (label, percent, amount) => ({
    label,
    percent,
    note: `${amount.toFixed(3)} ${formatAsset(lottery.asset)}`,
  })
  const shareParts = shares.length
    ? shares.map((share, idx) =>
        withAmount(`Winner ${idx + 1}`, (share / 100) * prizePoolPercent, prizePool * (share / 100)))
    : [withAmount('Prize Pool', prizePoolPercent, prizePool)]

  const totalTickets = lottery.total_tickets_sold || 0
  const ofTickets = (count) => (totalTickets > 0 ? (count / totalTickets) * 100 : 0)
  const ticketsByParticipant = new Map()
  for (const { participant, tickets } of participantData?.oki_lottery_v2_participant_summary || []) {
    const key = participant || ''
    ticketsByParticipant.set(key, (ticketsByParticipant.get(key) || 0) + (Number(tickets) || 0))
  }

  const chartParts = {
    prize: [
      ...(burnPercent > 0 ? [withAmount('Burn', burnPercent, burnAmount)] : []),
      ...(donationPercent > 0 ? [withAmount('Donation', donationPercent, donationAmount)] : []),
      ...shareParts,
    ],
    tickets: [
      { label: 'Your Tickets', percent: ofTickets(userTickets) },
      { label: 'Other Tickets', percent: ofTickets(totalTickets - userTickets) },
    ],
    buyers: totalTickets > 0
      ? [...ticketsByParticipant]
          .sort((a, b) => b[1] - a[1])
          .map(([participant, tickets]) => ({
            label: formatParticipant(participant),
            percent: ofTickets(tickets),
            note: `${tickets} tickets`,
          }))
      : [],
  }

  const asset = formatAsset(lottery.asset)
  const money = (amount) => `${amount.toFixed(3)} ${asset}`
  const profile = (name) => (name ? `https://ecency.com/@${name}` : undefined)
  const winners = lottery.is_executed ? lottery.winners || [] : []

  return (
    <DetailView>
      <DetailHead title={lottery.name || `Lottery #${lottery.id}`} description={description} account={lottery.creator}>
        {!lottery.is_executed && !canExecute && onBuyTickets && (
          <Button small variant="primary" onClick={onBuyTickets}>
            <FontAwesomeIcon icon={faTicket} /> Buy Tickets
          </Button>
        )}
        {canExecute && onExecute && (
          <Button small variant="primary" onClick={onExecute}>
            <FontAwesomeIcon icon={faTrophy} /> Execute Lottery
          </Button>
        )}
        {lotteryPostUrl && <OutsideLink href={lotteryPostUrl}>Open Post</OutsideLink>}
        <CopyUrlButton type={DEEP_LINK_TYPES.LOTTERY} id={lottery.id} />
      </DetailHead>

      {(winners.length > 0 || shares.length > 0 || (donationPercent > 0 && donationName)) && (
        <Collapsible title={shares.length === 1 ? 'Winner' : 'Winners'}>
          <div className="people">
            {winners.length > 0
              ? winners.map((winner, idx) => {
                  const name = String(winner || '').replace(/^hive:/i, '')
                  return (
                    <Person key={idx} heading={`#${idx + 1}`} account={winner} link={profile(name)} name={name || 'unknown'}>
                      <span className="accent">{money(Number(lottery.winner_amounts?.[idx]) || 0)}</span>
                    </Person>
                  )
                })
              : shares.map((share, idx) => (
                  <Person key={idx} heading={`#${idx + 1}`} name="TBD">
                    <span className="accent">~{money(prizePool * (share / 100))}</span>
                  </Person>
                ))}
            {donationPercent > 0 && donationName && (
              <Person heading="Donation" account={lottery.donation_account} link={profile(donationName)} name={donationName}>
                <span className="accent">{lottery.is_executed ? '' : '~'}{money(donationAmount)}</span>
              </Person>
            )}
          </div>
        </Collapsible>
      )}

      <DetailColumns>
        <Collapsible title="Details">
          <Facts
            rows={[
              ['Lottery ID', lottery.id],
              ['Ticket Price', <>{lottery.ticket_price} {asset} <GamblingInfoIcon size={14} context="lottery" /></>],
              [
                'Your Tickets',
                userTickets > 0
                  ? `${userTickets} (${((userTickets / (totalTickets || 1)) * 100).toFixed(1)}% of total)`
                  : userTickets,
              ],
              ['Total Tickets Sold', totalTickets],
              ['Participants', lottery.unique_participants || 0],
              ['Deadline', formatDeadline(lottery.deadline)],
              ['Countdown', canExecute ? <span className="accent">Ready to execute!</span> : countdown],
              ['Burn Amount', `${money(burnAmount)} (${burnPercent}%)`],
              donationPercent > 0 && [
                'Donation',
                <>
                  {money(donationAmount)} ({donationPercent}%) to{' '}
                  <a href={profile(donationName)} target="_blank" rel="noreferrer">@{donationName}</a>
                  {donationPostUrl && <> <OutsideLink href={donationPostUrl}>Open Post</OutsideLink></>}
                </>,
              ],
              ['Prize Pool', <span className="accent">{money(prizePool)}</span>],
            ]}
          />
        </Collapsible>

        <Collapsible title="Charts">
          <Tabs small tabs={CHART_TABS} activeTab={activeChart} onChange={setActiveChart} />
          <div className="mt-2">
            {chartParts[activeChart].length > 0 ? (
              <PieWithLegend parts={chartParts[activeChart]} />
            ) : (
              <div className="dim center">No ticket buyer data.</div>
            )}
          </div>
        </Collapsible>
      </DetailColumns>
    </DetailView>
  )
}
