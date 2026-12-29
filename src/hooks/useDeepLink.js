import { useCallback, useEffect, useState } from 'preact/hooks'
import { DAO_CONTRACT } from '../data/contracts'
import { safeReplaceState } from '../lib/navigation.js'

export const DEEP_LINK_TYPES = {
  LOTTERY: 'lottery',
  DAO: 'dao',
  GAME: 'game',
  PROPOSAL: 'proposal',
}

/** Undefined for what the selected network does not have. */
export const DEEP_LINK_CONTRACT_IDS = {
  [DEEP_LINK_TYPES.LOTTERY]: 'vsc1BiM4NC1yeGPCjmq8FC3utX8dByizjcCBk7',
  [DEEP_LINK_TYPES.DAO]: DAO_CONTRACT?.vscId,
  [DEEP_LINK_TYPES.GAME]: 'vsc1BVLuXCWC1UShtDBenWJ2B6NWpnyV2T637n',
  [DEEP_LINK_TYPES.PROPOSAL]: DAO_CONTRACT?.vscId,
}

/** "#game/12" -> { type: 'game', id: '12' }, or null. */
export function parseDeepLink(hash) {
  const [, type, id] = String(hash ?? '').match(/^#(lottery|dao|game|proposal)\/(.+)$/) ?? []
  return type ? { type, id } : null
}

/**
 * Shared links are paths (/game/12), because sites that show a preview never
 * see the part behind "#". Inside the terminal the hash is used.
 */
export const generateDeepLinkUrl = (type, id) => `${window.location.origin}/${type}/${id}`

/** Turns the path of a shared link into its hash. Call once, before the first render. */
export function adoptSharedPath() {
  const link = parseDeepLink(window.location.pathname.replace(/^\//, '#').replace(/\/$/, ''))
  if (link) window.history.replaceState(null, '', `/#${link.type}/${link.id}`)
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Without clipboard access, e.g. on plain http.
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  }
}

/** Shows the link of what is open in the address bar, without a history entry. */
export function updateUrlToDeepLink(type, id) {
  if (!type || id === undefined || id === null) return
  safeReplaceState({ page: 1, deepLink: { type, id } }, '', `#${type}/${id}`)
}

export function resetUrlFromDeepLink(pageIndex = 1) {
  safeReplaceState({ page: pageIndex }, '', `#p${pageIndex}`)
}

/** What still has to be opened, from the address or from openDeepLink(). */
export function useDeepLink() {
  const [deepLink, setDeepLink] = useState(() => parseDeepLink(window.location.hash))

  useEffect(() => {
    const onHashChange = () => {
      const link = parseDeepLink(window.location.hash)
      if (link) setDeepLink(link)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  /** Called by the screen that has opened it. */
  const clearDeepLink = useCallback((pageIndex = 1) => {
    setDeepLink(null)
    resetUrlFromDeepLink(pageIndex)
  }, [])

  return { deepLink, openDeepLink: setDeepLink, clearDeepLink }
}
