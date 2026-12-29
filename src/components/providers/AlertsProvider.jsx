import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { useClient, useQuery, useSubscription } from '@urql/preact'
import {
  ALERTS_START_QUERY, DRAW_ALERTS_SUBSCRIPTION, GAME_ALERTS_SUBSCRIPTION, MY_GAME_QUERY, MY_TICKETS_QUERY,
} from '../../data/alerts_gql.js'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'
import { drawAlert, gameAlert } from '../../lib/alerts.js'
import { playBeep } from '../../lib/beep.js'
import { useNavigation } from '../../lib/navigationContext.js'
import { onNotificationClick, showNotification } from '../../lib/notifications.js'
import Button from '../ui/Button.jsx'
import IconButton from '../ui/IconButton.jsx'

const TOAST_MS = 12_000

const playAlert = () => {
  playBeep(800, 100, 'sawtooth')
  setTimeout(() => playBeep(1000, 50, 'sawtooth'), 110)
}

/** Listens to games and lottery draws and tells the user about their own. */
export default function AlertsProvider({ children }) {
  const { user } = useAioha()
  const client = useClient()
  const { openLink } = useNavigation()
  const [toast, setToast] = useState(null)
  const address = user ? `hive:${user.replace(/^hive:/, '').toLowerCase()}` : null

  const [{ data: start }] = useQuery({ query: ALERTS_START_QUERY, pause: !address, requestPolicy: 'network-only' })

  const announce = useCallback((alert, link) => {
    if (!alert) return
    playAlert()
    if (document.hidden || !document.hasFocus()) showNotification(alert.title, alert.body, link)
    setToast({ ...alert, link })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(id)
  }, [toast])

  const open = (link) => {
    setToast(null)
    openLink(link.type, link.id)
  }
  const openRef = useRef(open)
  openRef.current = open
  useEffect(() => onNotificationClick((link) => openRef.current(link)), [])

  const load = (query, id) => client.query(query, { id, user: address }, { requestPolicy: 'network-only' }).toPromise()

  useNewEvents(GAME_ALERTS_SUBSCRIPTION, address && start?.games?.[0]?.indexer_block_height, async (event) => {
    const { data } = await load(MY_GAME_QUERY, event.id)
    announce(gameAlert(event, data?.active?.[0] ?? data?.completed?.[0], address), { type: DEEP_LINK_TYPES.GAME, id: event.id })
  })

  useNewEvents(DRAW_ALERTS_SUBSCRIPTION, address && start?.draws?.[0]?.indexer_block_height, async ({ id }) => {
    const { data } = await load(MY_TICKETS_QUERY, id)
    announce(drawAlert(id, data?.tickets), { type: DEEP_LINK_TYPES.LOTTERY, id })
  })

  return (
    <>
      {children}
      {toast && (
        <div className="toast" role="status">
          <div className="grow">
            <b>{toast.title}</b>
            <div>{toast.body}</div>
          </div>
          <Button small variant="primary" onClick={() => open(toast.link)}>Open</Button>
          <IconButton small variant="quiet" title="Dismiss" onClick={() => setToast(null)}>x</IconButton>
        </div>
      )}
    </>
  )
}

/** Runs the callback once for every event after the given block. */
function useNewEvents(query, from, onEvent) {
  const callbackRef = useRef(onEvent)
  callbackRef.current = onEvent
  // As a handler and not from the state, which may skip results that come at once.
  useSubscription({ query, variables: from ? { from } : undefined, pause: !from }, (_, data) => {
    data?.events?.forEach((event) => callbackRef.current(event))
    return null
  })
}
