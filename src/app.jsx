import { useState, useEffect, useMemo, useRef } from 'preact/hooks'

import { Aioha } from '@aioha/aioha'
import { AiohaProvider } from '@aioha/react-ui'


import StepConnect from './components/StepConnect/StepConnect.jsx'
import StepSelect from './components/StepSelect/StepSelect.jsx'
import StepExecute from './components/StepExecute/StepExecute.jsx'
import StepGame from './components/StepGame/StepGame.jsx'
import { AccountBalanceProvider } from './components/terminal/providers/AccountBalanceProvider.jsx'
import AlertsProvider from './components/providers/AlertsProvider.jsx'
import { LoginProvider } from './components/common/LoginProvider.jsx'
import Shell from './components/terminal/Shell.jsx'
import { adoptSharedPath, useDeepLink, parseDeepLink, DEEP_LINK_CONTRACT_IDS, DEEP_LINK_TYPES } from './hooks/useDeepLink.js'
import { useNetworkType, NETWORK_TYPES, NETWORK_CONFIGS } from './components/terminal/providers/NetworkTypeProvider.jsx'
import { getNetworkTypeCookie } from './lib/cookies.js'
import { PopupProvider } from './popup/PopupProvider.jsx'
import { notify } from './lib/dialog.js'
import { NavigationContext } from './lib/navigationContext.js'
import { safePushState, safeReplaceState } from './lib/navigation.js'

adoptSharedPath()

const NOT_ON_NETWORK = 'DAOs only exist on the testnet right now. You can switch the network under System.'
const MAX_PAGE_INDEX = 3
// Games open on their own page, everything else within the contracts.
const pageOfLink = (type) => (type === DEEP_LINK_TYPES.GAME ? 3 : 1)
const clampPageIndex = (value) => Math.min(Math.max(value, 0), MAX_PAGE_INDEX)
const getInitialPageIndex = () => {
  if (typeof window === 'undefined') {
    return 0
  }
  // Check for deep link first
  const deepLink = parseDeepLink(window.location.hash)
  if (deepLink) {
    return pageOfLink(deepLink.type)
  }
  const statePage = window.history.state?.page
  if (typeof statePage === 'number') {
    const clamped = clampPageIndex(statePage)
    // Redirect page 2 (execute form) to page 1 (select) on refresh - form state is lost
    return clamped === 2 ? 1 : clamped
  }
  const hashMatch = window.location.hash.match(/^#p(\d)$/)
  if (hashMatch) {
    const candidate = clampPageIndex(Number(hashMatch[1]))
    if (!Number.isFinite(candidate)) return 0
    // Redirect page 2 (execute form) to page 1 (select) on refresh - form state is lost
    return candidate === 2 ? 1 : candidate
  }
  return 0
}

// Get initial network type from cookie to configure aioha
const getInitialNetworkConfig = () => {
  const savedNetwork = getNetworkTypeCookie()
  const networkType = savedNetwork && Object.values(NETWORK_TYPES).includes(savedNetwork)
    ? savedNetwork
    : NETWORK_TYPES.MAIN_NET
  return NETWORK_CONFIGS[networkType]
}

const initialNetworkConfig = getInitialNetworkConfig()

// Create Aioha with the correct API endpoint for the network
const [hiveNode, ...backupNodes] = initialNetworkConfig.hiveNodes
const aioha = new Aioha(hiveNode, backupNodes)
aioha.setup({
  hiveauth: {
    name: 'Okinoko Terminal',
    description: 'Okinoko Terminal App'
  },
})
// Set VSC network ID
aioha.vscSetNetId(initialNetworkConfig.vscNetworkId)
// Set chain ID for testnet (required for MetaMask snap to sign correctly)
if (initialNetworkConfig.chainId) {
  aioha.setChainId(initialNetworkConfig.chainId)
}


if (import.meta.env.VITE_EXPOSE_ERUDA === 'true') {
  import('eruda').then(({ default: eruda }) => eruda.init())
}

export function App() {
  const [page, setPage] = useState(() => getInitialPageIndex())
  const [contractId, setContractId] = useState(() => {
    // Auto-select contract based on deep link
    if (typeof window === 'undefined') return ''
    const deepLink = parseDeepLink(window.location.hash)
    if (deepLink && DEEP_LINK_CONTRACT_IDS[deepLink.type]) {
      return DEEP_LINK_CONTRACT_IDS[deepLink.type]
    }
    return ''
  })
  const [fnName, setFnName] = useState('')
  const [params, setParams] = useState({})
  const popNavigationRef = useRef(false)
  const [invalidHash, setInvalidHash] = useState(false)
  const { deepLink, openDeepLink, clearDeepLink } = useDeepLink()
  const { networkType, registerAioha } = useNetworkType()
  const previousNetworkRef = useRef(networkType)

  // Register aioha instance with the network provider
  useEffect(() => {
    registerAioha(aioha)
  }, [registerAioha])

  // Handle network type changes - reload page to reinitialize aioha with correct config
  useEffect(() => {
    if (previousNetworkRef.current !== networkType) {
      previousNetworkRef.current = networkType
      // Reload the page to reinitialize aioha with the new network config
      window.location.reload()
    }
  }, [networkType])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    const hashMatch = window.location.hash.match(/^#p(\d)$/)
    if (!hashMatch || Number(hashMatch[1]) !== page) {
      safeReplaceState({ page }, '', `#p${page}`)
    }
    const handlePopState = (event) => {
      // A shared link pasted into this tab: start over from it.
      if (parseDeepLink(window.location.hash)) {
        window.location.reload()
        return
      }
      const nextPage = typeof event.state?.page === 'number' ? event.state.page : null
      if (nextPage === null) {
        setInvalidHash(true)
        setPage(0)
        return
      }
      const safe = clampPageIndex(nextPage)
      popNavigationRef.current = true
      setPage(safe)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    if (popNavigationRef.current) {
      popNavigationRef.current = false
      return
    }
    safePushState({ page }, '', `#p${page}`)
  }, [page])

  // A shared link to something this network does not have.
  useEffect(() => {
    if (!deepLink || DEEP_LINK_CONTRACT_IDS[deepLink.type]) return
    clearDeepLink(0)
    setPage(0)
    notify(NOT_ON_NETWORK)
  }, [deepLink, clearDeepLink])

  const navigation = useMemo(() => {
    const openContract = (nextContractId, nextFnName = '', nextParams = {}, nextPage = nextFnName ? 2 : 1) => {
      setInvalidHash(false)
      setContractId(nextContractId)
      setFnName(nextFnName)
      setParams(nextParams)
      setPage(nextPage)
    }
    return {
      openContract,
      openPage: setPage,
      openLink: (type, id) => {
        if (!DEEP_LINK_CONTRACT_IDS[type]) {
          notify(NOT_ON_NETWORK)
          return
        }
        openDeepLink({ type, id: String(id) })
        openContract(DEEP_LINK_CONTRACT_IDS[type], '', {}, pageOfLink(type))
      },
    }
  }, [openDeepLink])

  const selection = { contractId, setContractId, fnName, setFnName, params, setParams, setStep: setPage }
  const linking = { deepLink, clearDeepLink }

  const renderPage = () => {
    switch (invalidHash ? 0 : page) {
      case 1:
        return <StepSelect {...selection} {...linking} />
      case 2:
        return <StepExecute {...selection} />
      case 3:
        return <StepGame {...selection} {...linking} />
      default:
        return <StepConnect setStep={setPage} />
    }
  }

  return (
    <AiohaProvider aioha={aioha}>
      <NavigationContext.Provider value={navigation}>
        <AccountBalanceProvider>
          <LoginProvider>
            <PopupProvider>
              <AlertsProvider>
                <Shell>{renderPage()}</Shell>
              </AlertsProvider>
            </PopupProvider>
          </LoginProvider>
        </AccountBalanceProvider>
      </NavigationContext.Provider>
    </AiohaProvider>
  )
}
