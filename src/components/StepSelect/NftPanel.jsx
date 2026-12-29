import { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'preact/hooks'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faRocket,
  faImage,
  faPaperPlane,
  faFire,
  faHammer,
  faClockRotateLeft,
  faPause,
  faPlay,
  faUserShield,
  faLayerGroup,
  faHandshake,
  faLink,
  faGlobe,
  faTags,
  faBoxesStacked,
  faChevronRight,
  faChevronDown,
  faChevronLeft,
  faListOl,
  faKey,
  faFileLines,
} from '@fortawesome/free-solid-svg-icons'
import { KeyTypes } from '@aioha/aioha'
import { createClient as createWSClient } from 'graphql-ws'
import { useAioha } from '@aioha/react-ui'
import useTrackedContract from '../../lib/useTrackedContract.js'
import { PopupContext } from '../../popup/context.js'
import { useNetworkType } from '../terminal/providers/NetworkTypeProvider.jsx'
import ContractDeployPopup from '../terminal/SubTerminals/ContractDeployPopup.jsx'
import NftInitPopup from './NftInitPopup.jsx'
import NftMintPopup from './NftMintPopup.jsx'
import NftSendPopup from './NftSendPopup.jsx'
import NftBurnPopup from './NftBurnPopup.jsx'
import NftHistoryPopup from './NftHistoryPopup.jsx'
import NftBatchTransferPopup from './NftBatchTransferPopup.jsx'
import NftBurnBatchPopup from './NftBurnBatchPopup.jsx'
import NftApprovalPopup from './NftApprovalPopup.jsx'
import NftSetUriPopup from './NftSetUriPopup.jsx'
import NftSetBaseUriPopup from './NftSetBaseUriPopup.jsx'
import NftSetPropertiesPopup from './NftSetPropertiesPopup.jsx'
import NftChangeOwnerPopup from './NftChangeOwnerPopup.jsx'
import NftMintSeriesPopup from './NftMintSeriesPopup.jsx'
import NftTokenApprovePopup from './NftTokenApprovePopup.jsx'
import NftSetCollectionMetadataPopup from './NftSetCollectionMetadataPopup.jsx'
import NftDistributePopup from './NftDistributePopup.jsx'
import TokenActionMenu from './TokenActionMenu.jsx'
import DataTable from '../ui/DataTable.jsx'
import NftImage from '../common/NftImage.jsx'
import Button from '../ui/Button.jsx'
import Loading from '../ui/Loading.jsx'
import SortButton from '../ui/SortButton.jsx'
import { Tabs } from '../ui/Tabs.jsx'
import { Breadcrumb, CardGrid, FilterBar, FilterSelect, ListToolbar, NftCard } from './nftView.jsx'

const TABS = {
  YOUR_NFTS: 'your_nfts',
  YOUR_COLLECTIONS: 'your_collections',
}

const TYPE_OPTIONS = [
  { value: 'unique', label: 'Unique' },
  { value: 'editioned', label: 'Editioned' },
]

const DATE_OPTIONS = [
  { value: '24h', label: 'Last 24h' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '1y', label: 'Last year' },
]

const countLabel = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`

// ===== Image URL extraction from properties =====

const IMAGE_KEYS = ['image', 'imageurl', 'imageuri', 'icon', 'iconurl', 'thumbnail', 'thumbnailurl']

function extractImageUrl(properties) {
  if (!properties || typeof properties !== 'object') return null
  for (const key of Object.keys(properties)) {
    if (IMAGE_KEYS.includes(key.toLowerCase())) {
      const val = properties[key]
      if (typeof val === 'string' && val.trim()) return val.trim()
    }
  }
  return null
}


// ===== Hasura fetch helpers =====

async function fetchDeployedCodes(deployUrl, tag) {
  try {
    const url = tag ? `${deployUrl}/api/deployed-codes?tag=${tag}` : `${deployUrl}/api/deployed-codes`
    const res = await fetch(url)
    if (!res.ok) return []
    const data = await res.json()
    return data.codes || []
  } catch {
    return []
  }
}

// Only show contracts created on or after this date
const NFT_CUTOFF_DATE = new Date('2026-03-11T00:00:00Z')

async function fetchContractsByCode(gqlUrl, code) {
  try {
    const res = await fetch(gqlUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($code: String!) {
          findContract(filterOptions: { byCode: $code }) {
            id name creator code creation_ts
          }
        }`,
        variables: { code },
      }),
    })
    const data = await res.json()
    const contracts = data?.data?.findContract || []
    return contracts.filter((c) => c.creation_ts && new Date(c.creation_ts) >= NFT_CUTOFF_DATE)
  } catch {
    return []
  }
}

async function fetchNftOverview(indexerHasura, contractIds) {
  if (!indexerHasura || !contractIds.length) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!) {
          magi_nft_overview(where: { contract_id: { _in: $contractIds } }) {
            contract_id
            name
            symbol
            base_uri
            owner
            paused
            token_count
            total_minted
            total_burned
            init_ts
          }
        }`,
        variables: { contractIds },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_overview || []
  } catch {
    return []
  }
}

async function fetchOwnedNftCollections(indexerHasura, owner) {
  if (!indexerHasura || !owner) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($owner: String!) {
          magi_nft_overview(where: { owner: { _eq: $owner } }) {
            contract_id
            name
            symbol
            base_uri
            owner
            paused
            token_count
            total_minted
            total_burned
            init_ts
          }
        }`,
        variables: { owner },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_overview || []
  } catch {
    return []
  }
}

async function fetchNftBalances(indexerHasura, account) {
  if (!indexerHasura || !account) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($account: String!) {
          magi_nft_balances(where: { account: { _eq: $account } }) {
            contract_id
            token_id
            balance
          }
        }`,
        variables: { account },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_balances || []
  } catch {
    return []
  }
}

async function fetchNftTokenSupplies(indexerHasura, contractIds) {
  if (!indexerHasura || !contractIds.length) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!) {
          magi_nft_token_supply(where: { contract_id: { _in: $contractIds } }) {
            contract_id
            token_id
            current_supply
          }
        }`,
        variables: { contractIds },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_token_supply || []
  } catch {
    return []
  }
}

async function fetchNftTemplateTokens(indexerHasura, contractIds) {
  if (!indexerHasura || !contractIds.length) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!) {
          magi_nft_template_tokens(where: { contract_id: { _in: $contractIds } }) {
            contract_id
            template_id
            token_id
          }
        }`,
        variables: { contractIds },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_template_tokens || []
  } catch {
    return []
  }
}

async function fetchCollectionMetadatas(graphqlEndpoint, contractIds) {
  if (!graphqlEndpoint || !contractIds.length) return {}
  try {
    const results = await Promise.all(
      contractIds.map(async (contractId) => {
        try {
          const res = await fetch(graphqlEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: `query($contractId: String!, $keys: [String!]!) { getStateByKeys(contractId: $contractId, keys: $keys) }`,
              variables: { contractId, keys: ['collection_metadata'] },
            }),
          })
          const json = await res.json()
          const val = json?.data?.getStateByKeys?.['collection_metadata']
          if (!val) return [contractId, null]
          try {
            let parsed = JSON.parse(val)
            if (typeof parsed === 'string') parsed = JSON.parse(parsed)
            return [contractId, typeof parsed === 'object' && parsed !== null ? parsed : null]
          } catch { return [contractId, null] }
        } catch { return [contractId, null] }
      })
    )
    const map = {}
    for (const [id, meta] of results) { if (meta) map[id] = meta }
    return map
  } catch {
    return {}
  }
}

async function fetchNftMinters(indexerHasura, contractIds) {
  if (!indexerHasura || !contractIds.length) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!) {
          magi_nft_all_transfers(
            where: { indexer_contract_id: { _in: $contractIds }, from: { _eq: "" } }
            order_by: { indexer_block_height: asc }
          ) {
            indexer_contract_id
            token_id
            to
            indexer_ts
          }
        }`,
        variables: { contractIds },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_all_transfers || []
  } catch {
    return []
  }
}

async function fetchNftReceiveDates(indexerHasura, contractIds, account) {
  if (!indexerHasura || !contractIds.length || !account) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!, $account: String!) {
          magi_nft_all_transfers(
            where: { indexer_contract_id: { _in: $contractIds }, to: { _eq: $account } }
            order_by: { indexer_block_height: desc }
          ) {
            indexer_contract_id
            token_id
            indexer_ts
          }
        }`,
        variables: { contractIds, account },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_all_transfers || []
  } catch {
    return []
  }
}

async function fetchNftTokenInfo(indexerHasura, contractIds) {
  if (!indexerHasura || !contractIds.length) return []
  try {
    const res = await fetch(indexerHasura, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($contractIds: [String!]!) {
          magi_nft_token_info(where: { contract_id: { _in: $contractIds } }) {
            contract_id
            token_id
            max_supply
            soulbound
            has_properties
            created_ts
          }
        }`,
        variables: { contractIds },
      }),
    })
    const data = await res.json()
    return data?.data?.magi_nft_token_info || []
  } catch {
    return []
  }
}

const PAGE_SIZE = 50

const pageSelectorStyle = {
  display: 'flex', alignItems: 'center', gap: '10px', width: '100%',
  padding: '4px 0',  
  color: 'var(--dim)',
}
const pageArrowStyle = (enabled) => ({
  cursor: enabled ? 'pointer' : 'default',
  color: enabled ? 'var(--dim)' : 'var(--dim)',
  padding: '2px 6px',
})

function PageSelector({ page, totalPages, total, pageSize, onPageChange }) {
  if (totalPages <= 1) return null
  const from = page * pageSize + 1
  const to = Math.min((page + 1) * pageSize, total)
  return (
    <div style={pageSelectorStyle}>
      <span className="dim">{from}-{to} of {total}</span>
      <span className="ml-auto flex items-center gap-1">
        <span style={pageArrowStyle(page > 0)} onClick={() => page > 0 && onPageChange(page - 1)}>
          <FontAwesomeIcon icon={faChevronLeft} />
        </span>
        <span className="bright">
          {page + 1} / {totalPages}
        </span>
        <span style={pageArrowStyle(page < totalPages - 1)} onClick={() => page < totalPages - 1 && onPageChange(page + 1)}>
          <FontAwesomeIcon icon={faChevronRight} />
        </span>
      </span>
    </div>
  )
}

// ===== Component =====

export default function NftPanel({ user, isMobile }) {
  const [activeTab, setActiveTab] = useState(TABS.YOUR_NFTS)
  const [userCollections, setUserCollections] = useState([])
  const [collectionStates, setCollectionStates] = useState({})
  const [collectionMetadata, setCollectionMetadata] = useState({})
  const [userNfts, setUserNfts] = useState([])
  const [mintedTokens, setMintedTokens] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingNfts, setLoadingNfts] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [mintSearchQuery, setMintSearchQuery] = useState('')
  const [filterCollection, setFilterCollection] = useState('')
  const [filterType, setFilterType] = useState('') // '', 'unique', 'editioned'
  const [filterMinter, setFilterMinter] = useState('')
  const [filterMintDate, setFilterMintDate] = useState('') // '', '24h', '7d', '30d', '90d', '1y'
  const [filterReceivedDate, setFilterReceivedDate] = useState('') // same options
  const [showMintFilters, setShowMintFilters] = useState(false)
  const [mintFilterType, setMintFilterType] = useState('') // '', 'unique', 'editioned'
  const [mintFilterSoulbound, setMintFilterSoulbound] = useState('') // '', 'yes', 'no'
  const [sortCol, setSortCol] = useState(null) // 'collection', 'tokenId', 'balance', 'type', 'minter'
  const [sortDir, setSortDir] = useState('asc')
  const [expandedGroups, setExpandedGroups] = useState(() => {
    try { return JSON.parse(localStorage.getItem('nftPanel_expandedGroups')) || {} } catch { return {} }
  })
  const [pageIndexes, setPageIndexes] = useState({}) // key -> current page (0-based)
  const getPage = (key) => pageIndexes[key] || 0
  const setPage = (key, page) => setPageIndexes((prev) => ({ ...prev, [key]: page }))
  const [nftViewMode, setNftViewMode] = useState(() => localStorage.getItem('nftPanel_nftViewMode') || 'tiles')
  const [mintViewMode, setMintViewMode] = useState(() => localStorage.getItem('nftPanel_mintViewMode') || 'tiles')
  const [tilesSelectedCollection, setTilesSelectedCollection] = useState(null) // contractId or null
  const [tilesSelectedTemplate, setTilesSelectedTemplate] = useState(null) // templateId or null
  const [mintTilesSelectedCollection, setMintTilesSelectedCollection] = useState(null) // contractId or null
  const [mintTilesSelectedTemplate, setMintTilesSelectedTemplate] = useState(null) // templateId or null
  const [nftImageUrls, setNftImageUrls] = useState({}) // 'contractId:tokenId' -> image URL
  const [nftNames, setNftNames] = useState({}) // 'contractId:tokenId' -> name string
  const { aioha } = useAioha()
  const { callContract } = useTrackedContract(aioha)
  const popup = useContext(PopupContext)
  const { networkConfig } = useNetworkType()

  const openNftPopup = useCallback((opts) => {
    popup?.openPopup?.({ ...opts, confirmOnBackdrop: true })
  }, [popup])

  const hiveAccount = user ? (user.startsWith('hive:') ? user : `hive:${user}`) : null

  const deployPollRef = useRef(null)
  const collectionsCountRef = useRef(0)

  // Persist view modes and expanded groups to localStorage
  useEffect(() => { localStorage.setItem('nftPanel_nftViewMode', nftViewMode) }, [nftViewMode])
  useEffect(() => { localStorage.setItem('nftPanel_mintViewMode', mintViewMode) }, [mintViewMode])
  useEffect(() => { localStorage.setItem('nftPanel_expandedGroups', JSON.stringify(expandedGroups)) }, [expandedGroups])

  // Stop deploy polling when a new contract is discovered
  useEffect(() => {
    const prevCount = collectionsCountRef.current
    collectionsCountRef.current = userCollections.length
    if (deployPollRef.current && userCollections.length > prevCount && prevCount > 0) {
      clearInterval(deployPollRef.current)
      deployPollRef.current = null
    }
  }, [userCollections.length])

  // Cleanup deploy polling on unmount
  useEffect(() => {
    return () => {
      if (deployPollRef.current) clearInterval(deployPollRef.current)
    }
  }, [])

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!user) {
      setUserCollections([])
      setCollectionStates({})
      setUserNfts([])
      return
    }

    if (!silent) {
      setLoading(true)
      setLoadingNfts(true)
    }

    const codes = await fetchDeployedCodes(networkConfig.contractDeployUrl, 'nft')
    const allContracts = []
    for (const code of codes) {
      const contracts = await fetchContractsByCode(networkConfig.graphqlEndpoint, code)
      for (const c of contracts) {
        if (c.creator === hiveAccount) {
          allContracts.push(c)
        }
      }
    }

    // Also fetch collections owned by user (includes transferred-in)
    const ownedOverviews = await fetchOwnedNftCollections(networkConfig.hasuraHttp, hiveAccount)
    const createdIds = new Set(allContracts.map((c) => c.id))
    for (const o of ownedOverviews) {
      if (!createdIds.has(o.contract_id)) {
        allContracts.push({ id: o.contract_id, name: o.name || '', creator: '' })
      }
    }

    setUserCollections(allContracts)
    if (!silent) setLoading(false)

    // Fetch overviews for all contracts
    const balances = await fetchNftBalances(networkConfig.hasuraHttp, hiveAccount)
    const balanceContractIds = [...new Set(balances.map((b) => b.contract_id))]
    const ownedContractIds = allContracts.map((c) => c.id)
    const allContractIds = [...new Set([...ownedContractIds, ...balanceContractIds])]

    const overviews = allContractIds.length
      ? await fetchNftOverview(networkConfig.hasuraHttp, allContractIds)
      : []

    // Build state map for collections (include balance-only contracts the user holds NFTs in)
    const creatorById = new Map(allContracts.map((c) => [c.id, c.creator]))
    const states = {}
    for (const contractId of allContractIds) {
      const overview = overviews.find((o) => o.contract_id === contractId)
      if (overview) {
        states[contractId] = {
          isInit: true,
          name: overview.name || '',
          symbol: overview.symbol || '',
          baseUri: overview.base_uri || '',
          owner: overview.owner || '',
          paused: !!overview.paused,
          tokenCount: Number(overview.token_count) || 0,
          totalMinted: Number(overview.total_minted) || 0,
          totalBurned: Number(overview.total_burned) || 0,
          initTs: overview.init_ts || '',
        }
      } else {
        states[contractId] = { isInit: false, name: '', symbol: '', baseUri: '', owner: creatorById.get(contractId) || '', paused: false, tokenCount: 0, totalMinted: 0, totalBurned: 0, initTs: '' }
      }
    }
    setCollectionStates(states)

    fetchCollectionMetadatas(networkConfig.graphqlEndpoint, allContractIds).then(setCollectionMetadata)

    // Fetch token supplies, minters, template relationships, token info, and receive dates
    const [supplies, mintEvents, templateTokens, tokenInfos, receiveDates] = await Promise.all([
      fetchNftTokenSupplies(networkConfig.hasuraHttp, allContractIds),
      fetchNftMinters(networkConfig.hasuraHttp, allContractIds),
      fetchNftTemplateTokens(networkConfig.hasuraHttp, allContractIds),
      fetchNftTokenInfo(networkConfig.hasuraHttp, allContractIds),
      fetchNftReceiveDates(networkConfig.hasuraHttp, allContractIds, hiveAccount ? `hive:${hiveAccount}` : ''),
    ])

    // Build supply lookup: contractId:tokenId -> supply
    const supplyMap = {}
    for (const s of supplies) {
      supplyMap[`${s.contract_id}:${s.token_id}`] = Number(s.current_supply) || 0
    }

    // Build minter + mint date lookup
    const minterMap = {}
    const mintDateMap = {}
    for (const e of mintEvents) {
      const key = `${e.indexer_contract_id}:${e.token_id}`
      if (!minterMap[key]) {
        minterMap[key] = e.to || ''
        mintDateMap[key] = e.indexer_ts || ''
      }
    }

    // Build template lookup: contractId:tokenId -> templateId
    const templateMap = {}
    for (const t of templateTokens) {
      templateMap[`${t.contract_id}:${t.token_id}`] = t.template_id
    }

    // Build soulbound + hasProperties + maxSupply + createdTs lookups
    const soulboundMap = {}
    const hasPropertiesMap = {}
    const maxSupplyMap = {}
    const createdTsMap = {}
    for (const t of tokenInfos) {
      const key = `${t.contract_id}:${t.token_id}`
      soulboundMap[key] = !!t.soulbound
      hasPropertiesMap[key] = !!t.has_properties
      maxSupplyMap[key] = Number(t.max_supply) || 0
      createdTsMap[key] = t.created_ts || ''
    }

    // Build receive date lookup (most recent transfer to user for each token)
    const receiveDateMap = {}
    for (const r of receiveDates) {
      const key = `${r.indexer_contract_id}:${r.token_id}`
      if (!receiveDateMap[key]) receiveDateMap[key] = r.indexer_ts || ''
    }

    // Build NFT rows from user balances
    const nftRows = []
    for (const b of balances) {
      const bal = Number(b.balance) || 0
      if (bal <= 0) continue
      const overview = overviews.find((o) => o.contract_id === b.contract_id)
      const key = `${b.contract_id}:${b.token_id}`
      const supply = supplyMap[key] || 0
      const maxSupply = maxSupplyMap[key] || 0
      nftRows.push({
        contractId: b.contract_id,
        tokenId: b.token_id,
        balance: bal,
        collectionName: overview?.name || '',
        symbol: overview?.symbol || '',
        paused: !!overview?.paused,
        supply,
        maxSupply,
        isUnique: maxSupply <= 1 && supply <= 1 && bal <= 1,
        minter: minterMap[key] || '',
        mintDate: mintDateMap[key] || createdTsMap[key] || '',
        receivedDate: receiveDateMap[key] || '',
        templateId: templateMap[key] || null,
        soulbound: soulboundMap[key] || false,
        hasProperties: hasPropertiesMap[key] || false,
      })
    }
    setUserNfts(nftRows)

    // Build "your mints" — all tokens in collections the user owns
    const ownedContractSet = new Set(allContracts.filter((c) => {
      const st = states[c.id]
      return st && st.owner === hiveAccount
    }).map((c) => c.id))

    const mintRows = []
    for (const s of supplies) {
      if (!ownedContractSet.has(s.contract_id)) continue
      const sup = Number(s.current_supply) || 0
      if (sup <= 0) continue
      const overview = overviews.find((o) => o.contract_id === s.contract_id)
      const key = `${s.contract_id}:${s.token_id}`
      const maxSup = maxSupplyMap[key] || 0
      mintRows.push({
        contractId: s.contract_id,
        tokenId: s.token_id,
        supply: sup,
        maxSupply: maxSup,
        isUnique: maxSup <= 1 && sup <= 1,
        collectionName: overview?.name || '',
        symbol: overview?.symbol || '',
        minter: minterMap[key] || '',
        templateId: templateMap[key] || null,
        soulbound: soulboundMap[key] || false,
        hasProperties: hasPropertiesMap[key] || false,
      })
    }
    setMintedTokens(mintRows)

    if (!silent) setLoadingNfts(false)
  }, [user, hiveAccount, networkConfig.contractDeployUrl, networkConfig.graphqlEndpoint, networkConfig.hasuraHttp])

  // Fetch user's deployed NFT contracts and balances
  useEffect(() => {
    loadAll()
  }, [loadAll])

  const refreshStates = useCallback(async () => {
    const balances = await fetchNftBalances(networkConfig.hasuraHttp, hiveAccount)
    const balanceContractIds = [...new Set(balances.map((b) => b.contract_id))]
    const ownedContractIds = userCollections.map((c) => c.id)
    const allContractIds = [...new Set([...ownedContractIds, ...balanceContractIds])]

    const overviews = allContractIds.length
      ? await fetchNftOverview(networkConfig.hasuraHttp, allContractIds)
      : []

    const creatorById = new Map(userCollections.map((c) => [c.id, c.creator]))
    const states = {}
    for (const contractId of allContractIds) {
      const overview = overviews.find((o) => o.contract_id === contractId)
      if (overview) {
        states[contractId] = {
          isInit: true,
          name: overview.name || '',
          symbol: overview.symbol || '',
          baseUri: overview.base_uri || '',
          owner: overview.owner || '',
          paused: !!overview.paused,
          tokenCount: Number(overview.token_count) || 0,
          totalMinted: Number(overview.total_minted) || 0,
          totalBurned: Number(overview.total_burned) || 0,
          initTs: overview.init_ts || '',
        }
      } else {
        states[contractId] = { isInit: false, name: '', symbol: '', baseUri: '', owner: creatorById.get(contractId) || '', paused: false, tokenCount: 0, totalMinted: 0, totalBurned: 0, initTs: '' }
      }
    }
    setCollectionStates(states)

    fetchCollectionMetadatas(networkConfig.graphqlEndpoint, allContractIds).then(setCollectionMetadata)

    const [supplies, mintEvents, templateTokens, tokenInfos, receiveDates] = await Promise.all([
      fetchNftTokenSupplies(networkConfig.hasuraHttp, allContractIds),
      fetchNftMinters(networkConfig.hasuraHttp, allContractIds),
      fetchNftTemplateTokens(networkConfig.hasuraHttp, allContractIds),
      fetchNftTokenInfo(networkConfig.hasuraHttp, allContractIds),
      fetchNftReceiveDates(networkConfig.hasuraHttp, allContractIds, hiveAccount ? `hive:${hiveAccount}` : ''),
    ])
    const supplyMap = {}
    for (const s of supplies) supplyMap[`${s.contract_id}:${s.token_id}`] = Number(s.current_supply) || 0
    const minterMap = {}
    const mintDateMap = {}
    for (const e of mintEvents) {
      const key = `${e.indexer_contract_id}:${e.token_id}`
      if (!minterMap[key]) {
        minterMap[key] = e.to || ''
        mintDateMap[key] = e.indexer_ts || ''
      }
    }
    const templateMap = {}
    for (const t of templateTokens) {
      templateMap[`${t.contract_id}:${t.token_id}`] = t.template_id
    }
    const soulboundMap = {}
    const hasPropertiesMap = {}
    const maxSupplyMap = {}
    const createdTsMap = {}
    for (const t of tokenInfos) {
      const key = `${t.contract_id}:${t.token_id}`
      soulboundMap[key] = !!t.soulbound
      hasPropertiesMap[key] = !!t.has_properties
      maxSupplyMap[key] = Number(t.max_supply) || 0
      createdTsMap[key] = t.created_ts || ''
    }
    const receiveDateMap = {}
    for (const r of receiveDates) {
      const key = `${r.indexer_contract_id}:${r.token_id}`
      if (!receiveDateMap[key]) receiveDateMap[key] = r.indexer_ts || ''
    }

    const nftRows = []
    for (const b of balances) {
      const bal = Number(b.balance) || 0
      if (bal <= 0) continue
      const overview = overviews.find((o) => o.contract_id === b.contract_id)
      const key = `${b.contract_id}:${b.token_id}`
      const supply = supplyMap[key] || 0
      const maxSupply = maxSupplyMap[key] || 0
      nftRows.push({
        contractId: b.contract_id,
        tokenId: b.token_id,
        balance: bal,
        collectionName: overview?.name || '',
        symbol: overview?.symbol || '',
        paused: !!overview?.paused,
        supply,
        maxSupply,
        isUnique: maxSupply <= 1 && supply <= 1 && bal <= 1,
        minter: minterMap[key] || '',
        mintDate: mintDateMap[key] || createdTsMap[key] || '',
        receivedDate: receiveDateMap[key] || '',
        templateId: templateMap[key] || null,
        soulbound: soulboundMap[key] || false,
        hasProperties: hasPropertiesMap[key] || false,
      })
    }
    setUserNfts(nftRows)

    // Build "your mints"
    const ownedContractSet = new Set(userCollections.filter((c) => {
      const st = states[c.id]
      return st && st.owner === hiveAccount
    }).map((c) => c.id))

    const mintRows = []
    for (const s of supplies) {
      if (!ownedContractSet.has(s.contract_id)) continue
      const sup = Number(s.current_supply) || 0
      if (sup <= 0) continue
      const overview = overviews.find((o) => o.contract_id === s.contract_id)
      const key = `${s.contract_id}:${s.token_id}`
      const maxSup = maxSupplyMap[key] || 0
      mintRows.push({
        contractId: s.contract_id,
        tokenId: s.token_id,
        supply: sup,
        maxSupply: maxSup,
        isUnique: maxSup <= 1 && sup <= 1,
        collectionName: overview?.name || '',
        symbol: overview?.symbol || '',
        minter: minterMap[key] || '',
        templateId: templateMap[key] || null,
        soulbound: soulboundMap[key] || false,
        hasProperties: hasPropertiesMap[key] || false,
      })
    }
    setMintedTokens(mintRows)
  }, [userCollections, hiveAccount, networkConfig.hasuraHttp])

  // Fetch image URLs from properties for NFTs that have them (or inherit from templates)
  useEffect(() => {
    const allTokens = [...userNfts, ...mintedTokens]
    if (!allTokens.length || !networkConfig.graphqlEndpoint) return

    // Group by contractId — always fetch props from node (indexer has_properties
    // flag is only set by standalone setProperties calls, not by mint-time props)
    const byContract = {}
    for (const n of allTokens) {
      if (!byContract[n.contractId]) byContract[n.contractId] = new Set()
      byContract[n.contractId].add(n.tokenId)
      if (n.templateId) byContract[n.contractId].add(n.templateId)
    }
    if (!Object.keys(byContract).length) return

    let cancelled = false
    ;(async () => {
      const imageMap = {}
      const nameMap = {}
      for (const [contractId, tokenIdSet] of Object.entries(byContract)) {
        const keys = [...tokenIdSet].map((id) => `props|${id}`)
        try {
          const res = await fetch(networkConfig.graphqlEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: `query($contractId: String!, $keys: [String!]!) { getStateByKeys(contractId: $contractId, keys: $keys) }`,
              variables: { contractId, keys },
            }),
          })
          const json = await res.json()
          const state = json?.data?.getStateByKeys
          if (!state) continue
          for (const tokenId of tokenIdSet) {
            const val = state[`props|${tokenId}`]
            if (!val) continue
            try {
              let parsed = JSON.parse(val)
              if (typeof parsed === 'string') parsed = JSON.parse(parsed)
              const url = extractImageUrl(parsed)
              if (url) imageMap[`${contractId}:${tokenId}`] = url
              if (parsed?.name) nameMap[`${contractId}:${tokenId}`] = parsed.name
            } catch { /* ignore */ }
          }
        } catch { /* ignore */ }
      }
      // For tokens that inherit from a template, use the template's image/name
      for (const n of allTokens) {
        const key = `${n.contractId}:${n.tokenId}`
        if (n.templateId) {
          const tplKey = `${n.contractId}:${n.templateId}`
          if (!imageMap[key] && imageMap[tplKey]) imageMap[key] = imageMap[tplKey]
          if (!nameMap[key] && nameMap[tplKey]) nameMap[key] = nameMap[tplKey]
        }
      }
      if (!cancelled) {
        setNftImageUrls(imageMap)
        setNftNames(nameMap)
      }
    })()
    return () => { cancelled = true }
  }, [userNfts, mintedTokens, networkConfig.graphqlEndpoint])

  // Real-time subscriptions — only refresh when current user is involved
  useEffect(() => {
    if (!hiveAccount || !networkConfig.hasuraWs) return

    const wsClient = createWSClient({ url: networkConfig.hasuraWs })

    // Transfer events where user is sender or receiver (any contract)
    const transferSub = wsClient.iterate({
      query: `subscription($user: String!) {
        magi_nft_transfer_single_events(
          where: { _or: [{ from: { _eq: $user } }, { to: { _eq: $user } }] }
          order_by: { indexer_block_height: desc }
          limit: 1
        ) { indexer_block_height }
      }`,
      variables: { user: hiveAccount },
    })

    const batchTransferSub = wsClient.iterate({
      query: `subscription($user: String!) {
        magi_nft_transfer_batch_events(
          where: { _or: [{ from: { _eq: $user } }, { to: { _eq: $user } }] }
          order_by: { indexer_block_height: desc }
          limit: 1
        ) { indexer_block_height }
      }`,
      variables: { user: hiveAccount },
    })

    // Init events where user is the owner (catches newly deployed contracts)
    const initSub = wsClient.iterate({
      query: `subscription($owner: String!) {
        magi_nft_init_events(
          where: { owner: { _eq: $owner } }
          order_by: { indexer_block_height: desc }
          limit: 1
        ) { indexer_block_height }
      }`,
      variables: { owner: hiveAccount },
    })

    let cancelled = false
    const listen = async (sub) => {
      let isFirst = true
      try {
        for await (const _ of sub) {
          if (cancelled) break
          if (isFirst) { isFirst = false; continue }
          loadAll({ silent: true })
        }
      } catch { /* ignore */ }
    }
    listen(transferSub)
    listen(batchTransferSub)
    listen(initSub)

    return () => {
      cancelled = true
      wsClient.dispose()
    }
  }, [hiveAccount, networkConfig.hasuraWs, loadAll])

  // ===== Handlers =====

  const handleDeployClick = useCallback(() => {
    if (!user) {
      openNftPopup({ title: 'Login required', body: 'Please connect your account to deploy an NFT contract.' })
      return
    }
    const capturedAioha = aioha
    const capturedUser = user
    const deployState = { isProcessing: false }
    openNftPopup({
      title: 'Deploy NFT Contract',
      body: () => (
        <ContractDeployPopup
          onClose={() => popup?.closePopup?.()}
          aioha={capturedAioha}
          user={capturedUser}
          description="Deploy your own NFT contract (aligned with ERC-1155) to the Magi network. In your new collection you can mint nfts."
          filterTag="nft"
          hideSourceTabs
          hideTemplateDropdown
          nameLabel="Collection Name"
          deployButtonLabel="Deploy NFT Contract"
          onProcessingChange={(processing) => { deployState.isProcessing = processing }}
          onDeploySuccess={() => {
            // Poll for the new contract to appear on chain
            if (deployPollRef.current) clearInterval(deployPollRef.current)
            let attempts = 0
            deployPollRef.current = setInterval(() => {
              attempts++
              if (attempts > 24) { // 24 * 5s = 2 min max
                clearInterval(deployPollRef.current)
                deployPollRef.current = null
                return
              }
              loadAll({ silent: true })
            }, 5000)
            loadAll()
          }}
        />
      ),
      width: '40vw',
      confirmClose: () => deployState.isProcessing ? 'Deployment is in progress. Are you sure you want to close?' : false,
    })
  }, [user, aioha, popup, loadAll])

  const handleInitClick = useCallback((contractId) => {
    const contract = userCollections.find((c) => c.id === contractId)
    openNftPopup({
      title: 'Initialize NFT Collection',
      body: () => (
        <NftInitPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          defaultName={contract?.name || ''}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, userCollections, refreshStates])

  const handleMintClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Mint — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftMintPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          collectionInfo={state}
          hasuraHttp={networkConfig.hasuraHttp}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleMintMoreClick = useCallback((contractId, tokenId, isEditioned) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Mint — ${state?.symbol || 'NFT'} — ${tokenId}`,
      body: () => (
        <NftMintPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          collectionInfo={state}
          hasuraHttp={networkConfig.hasuraHttp}
          initialTokenId={tokenId}
          initialEditioned={isEditioned}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleSendClick = useCallback((contractId, tokenId, balance, isUnique) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Send — ${state?.symbol || 'NFT'} #${tokenId}`,
      body: () => (
        <NftSendPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          tokenId={tokenId}
          balance={balance}
          isUnique={isUnique}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleDistributeClick = useCallback((contractId, tokenId, balance) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Distribute — ${state?.symbol || 'NFT'} #${tokenId}`,
      body: () => (
        <NftDistributePopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          tokenId={tokenId}
          balance={balance}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleBurnClick = useCallback((contractId, tokenId, balance, isUnique) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Burn — ${state?.symbol || 'NFT'} #${tokenId}`,
      body: () => (
        <NftBurnPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          tokenId={tokenId}
          balance={balance}
          isUnique={isUnique}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleHistoryClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `History — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftHistoryPopup
          contractId={contractId}
          collectionInfo={state}
          hasuraHttp={networkConfig.hasuraHttp}
          userAccount={hiveAccount}
        />
      ),
      width: '50vw',
    })
  }, [popup, collectionStates, networkConfig.hasuraHttp, hiveAccount])

  const handleCollectionInfoClick = useCallback(async (contractId) => {
    let info = collectionStates[contractId]
    if (!info || !info.isInit) {
      const overviews = await fetchNftOverview(networkConfig.hasuraHttp, [contractId])
      const o = overviews[0]
      if (o) {
        info = {
          name: o.name || '', symbol: o.symbol || '', baseUri: o.base_uri || '',
          owner: o.owner || '', paused: !!o.paused,
          tokenCount: Number(o.token_count) || 0, totalMinted: Number(o.total_minted) || 0,
          totalBurned: Number(o.total_burned) || 0, initTs: o.init_ts || '',
        }
      }
    }
    if (!info) return

    const userNftCount = userNfts.filter((n) => n.contractId === contractId).reduce((sum, n) => sum + n.balance, 0)

    const InfoTable = ({ items }) => (
      <table className="w-full" style={{ borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {items.map(([label]) => (
              <th key={label} className="dim left line-bottom" style={{ padding: '0.35rem 0.5rem' }}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {items.map(([label, value]) => (
              <td key={label} className="bright break" style={{ padding: '0.35rem 0.5rem' }}>{value}</td>
            ))}
          </tr>
        </tbody>
      </table>
    )

    const iconUrl = collectionMetadata[contractId]?.icon || null
    openNftPopup({
      title: `${info.symbol || '???'} — Collection Info`,
      body: () => (
        <div className="col gap-3 scroll" style={{ maxHeight: '60vh' }}>
          {/* Header */}
          <div className="flex items-center gap-3" style={{ padding: '0.5rem 0' }}>
            <div className="flex items-center justify-center no-shrink well clip" style={{ width: '80px', height: '80px', borderRadius: '50%', border: '2px solid var(--line)' }}>
              {iconUrl ? (
                <NftImage src={iconUrl} mode="tile" />
              ) : (
                <span className="accent" style={{ fontSize: '1.5rem' }}>
                  {(info.symbol || '???').slice(0, 4)}
                </span>
              )}
            </div>
            <div className="col gap-1 min-w-0 grow">
              <div className="bright" style={{ fontSize: '1.5rem' }}>
                {info.name || 'Unknown Collection'}
                {info.paused && (
                  <span className="err ml-2">
                    <FontAwesomeIcon icon={faPause} className="mr-1" />
                    PAUSED
                  </span>
                )}
              </div>
              <div className="dim break">
                {info.owner || '-'}
              </div>
            </div>
            <div className="col items-end no-shrink line" style={{ padding: '0.5rem 0.75rem' }}>
              <div className="dim">You Own</div>
              <div className="bright">
                {userNftCount} NFT{userNftCount !== 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* Supply table */}
          <InfoTable items={[
            ['Unique Tokens', info.tokenCount],
            ['Total Minted', info.totalMinted],
            ['Total Burned', info.totalBurned],
          ]} />

          {/* Details table */}
          <InfoTable items={[
            ['Contract', (
              <a href={`https://vsc.techcoderx.com/contract/${contractId}`} target="_blank" rel="noopener noreferrer" className="accent">
                {contractId.slice(0, 8)}...
              </a>
            )],
            ['Base URI', info.baseUri || '-'],
            ['Created', info.initTs ? new Date(info.initTs).toLocaleDateString() : '-'],
          ]} />
        </div>
      ),
      width: '35vw',
    })
  }, [collectionStates, collectionMetadata, userNfts, networkConfig.hasuraHttp, popup])

  const handleNftDetailClick = useCallback(async (nft) => {
    const state = collectionStates[nft.contractId] || {}
    const baseUri = state.baseUri || ''
    let imgSrc = nftImageUrls[`${nft.contractId}:${nft.tokenId}`] || (baseUri ? `${baseUri}${nft.tokenId}` : null)

    // Fetch properties from contract state (own + inherited from template)
    let properties = null
    let inheritedProperties = null
    try {
      const query = `query GetProps($contractId: String!, $keys: [String!]!) {
        getStateByKeys(contractId: $contractId, keys: $keys)
      }`
      const keys = [`props|${nft.tokenId}`]
      if (nft.templateId && nft.templateId !== nft.tokenId) keys.push(`props|${nft.templateId}`)
      const res = await fetch(networkConfig.graphqlEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables: { contractId: nft.contractId, keys } }),
      })
      const json = await res.json()
      const stateData = json?.data?.getStateByKeys
      if (stateData) {
        const ownVal = stateData[`props|${nft.tokenId}`]
        if (ownVal) {
          try { properties = JSON.parse(ownVal) } catch { properties = ownVal }
        }
        if (nft.templateId && nft.templateId !== nft.tokenId) {
          const tplVal = stateData[`props|${nft.templateId}`]
          if (tplVal) {
            try { inheritedProperties = JSON.parse(tplVal) } catch { inheritedProperties = tplVal }
          }
        }
      }
    } catch { /* ignore */ }

    // Effective properties: own if available, otherwise inherited
    const effectiveProperties = properties || inheritedProperties

    // Use image URL from properties if available
    if (effectiveProperties && typeof effectiveProperties === 'object') {
      const propImg = extractImageUrl(effectiveProperties)
      if (propImg) imgSrc = propImg
    }

    const InfoTable = ({ items }) => (
      <table className="w-full" style={{ borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {items.map(([label]) => (
              <th key={label} className="dim left line-bottom" style={{ padding: '0.35rem 0.5rem' }}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {items.map(([label, value]) => (
              <td key={label} className="bright break" style={{ padding: '0.35rem 0.5rem' }}>{value}</td>
            ))}
          </tr>
        </tbody>
      </table>
    )

    openNftPopup({
      title: `${state.symbol || '???'} — ${nft.tokenId}`,
      body: () => (
          <div className="col gap-3 scroll" style={{ maxHeight: '60vh', paddingLeft: '0.5rem', paddingRight: '0.5rem' }}>
            {/* Image */}
            <NftImage src={imgSrc} mode="large" />

            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="col gap-1 min-w-0 grow">
                <div className="bright" style={{ fontSize: '1.5rem' }}>
                  {nft.tokenId}
                </div>
                <div className="dim">
                  <span onClick={() => { popup?.closePopup?.(); handleCollectionInfoClick(nft.contractId) }} className="pointer" style={{ textDecoration: 'underline' }}>
                    {state.name || state.symbol || nft.contractId.slice(0, 12) + '…'}
                  </span>
                </div>
              </div>
              <div className="col items-end no-shrink line" style={{ padding: '0.5rem 0.75rem' }}>
                {nft.isUnique ? (
                  <div className="bright">Unique</div>
                ) : (
                  <>
                    <div className="dim">Editioned</div>
                    <div className="bright">
                      {nft.balance ?? nft.supply ?? '?'}/{nft.maxSupply || nft.supply || '?'}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Token info table */}
            <InfoTable items={[
              ['Properties', nft.templateId && nft.tokenId !== nft.templateId ? 'Inherited' : 'Own'],
              ['Soulbound', nft.soulbound ? 'Yes' : 'No'],
              ['Minter', nft.minter ? nft.minter.replace('hive:', '') : '-'],
              ...(nft.templateId && nft.templateId !== nft.tokenId ? [['Template', nft.templateId]] : []),
            ]} />

            {/* Details table */}
            <InfoTable items={[
              ['Contract', (
                <a href={`https://vsc.techcoderx.com/contract/${nft.contractId}`} target="_blank" rel="noopener noreferrer" className="accent">
                  {nft.contractId.slice(0, 8)}...
                </a>
              )],
              ['Collection', state.symbol || '???'],
              ...(baseUri ? [['URI', (
                <span className="accent break">{baseUri}{nft.tokenId}</span>
              )]] : []),
            ]} />

            {/* Properties */}
            {(properties || inheritedProperties) && (
              <div>
                <div className="dim mb-1">
                  Properties
                  {!properties && inheritedProperties && (
                    <span className="dim ml-1">
                      (inherited from {nft.templateId})
                    </span>
                  )}
                </div>
                <pre className="well line p-2 accent small pre-wrap break m-0 scroll" style={{ fontFamily: 'monospace', maxHeight: '200px' }}>
                  {typeof (properties || inheritedProperties) === 'object' ? JSON.stringify(properties || inheritedProperties, null, 2) : (properties || inheritedProperties)}
                </pre>
              </div>
            )}

          </div>
        ),
      width: '35vw',
    })
  }, [collectionStates, networkConfig.graphqlEndpoint, popup, handleCollectionInfoClick, nftImageUrls])

  const handlePauseToggle = useCallback(async (contractId, isPaused) => {
    const action = isPaused ? 'unpause' : 'pause'
    try {
      const res = await callContract(contractId, action, {}, 10000, [], KeyTypes.Active)
      if (res?.success) {
        refreshStates()
      } else {
        openNftPopup({ title: 'Error', body: res?.error || `Failed to ${action}` })
      }
    } catch (err) {
      openNftPopup({ title: 'Error', body: err.message || `Failed to ${action}` })
    }
  }, [aioha, popup, refreshStates])

  const handleBatchTransferClick = useCallback((contractId, filteredNfts) => {
    const state = collectionStates[contractId]
    const nftsForCollection = filteredNfts || userNfts.filter((n) => n.contractId === contractId)
    openNftPopup({
      title: `Batch Transfer — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftBatchTransferPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          userNfts={nftsForCollection}
          collectionInfo={state}
          nftImageUrls={nftImageUrls}
          baseUri={state?.baseUri}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, userNfts, refreshStates, nftImageUrls])

  const handleBurnBatchClick = useCallback((contractId, filteredNfts) => {
    const state = collectionStates[contractId]
    const nftsForCollection = filteredNfts || userNfts.filter((n) => n.contractId === contractId)
    openNftPopup({
      title: `Batch Burn — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftBurnBatchPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          userNfts={nftsForCollection}
          collectionInfo={state}
          nftImageUrls={nftImageUrls}
          baseUri={state?.baseUri}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, userNfts, refreshStates, nftImageUrls])

  const handleApprovalClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Approval — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftApprovalPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  const handleSetUriClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Set Token URI — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftSetUriPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  const handleSetBaseUriClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Set Base URI — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftSetBaseUriPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  const handleSetPropertiesClick = useCallback((contractId, tokenId, templateId, hasProperties) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Set Properties — ${state?.symbol || 'NFT'} #${tokenId}`,
      body: () => (
        <NftSetPropertiesPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          tokenId={tokenId}
          templateId={templateId && templateId !== tokenId ? templateId : null}
          hasOwnProperties={!!hasProperties}
          collectionInfo={state}
          graphqlEndpoint={networkConfig.graphqlEndpoint}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates, networkConfig])

  const handleChangeOwnerClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Transfer Ownership — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftChangeOwnerPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  const handleMintSeriesClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Mint Series — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftMintSeriesPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          collectionInfo={state}
          hasuraHttp={networkConfig.hasuraHttp}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleMintSeriesForTemplate = useCallback((contractId, templateTokenId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Mint Series — ${state?.symbol || 'NFT'} — ${templateTokenId}`,
      body: () => (
        <NftMintSeriesPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          user={user}
          contractId={contractId}
          collectionInfo={state}
          initialTemplateId={templateTokenId}
          hasuraHttp={networkConfig.hasuraHttp}
        />
      ),
      width: '35vw',
    })
  }, [user, aioha, popup, collectionStates, refreshStates])

  const handleTokenApproveClick = useCallback((contractId, initialTokenId, maxAmount, isUnique) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Token Approval — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftTokenApprovePopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
          initialTokenId={initialTokenId}
          maxAmount={maxAmount}
          isUnique={isUnique}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  const handleSetCollectionMetadataClick = useCallback((contractId) => {
    const state = collectionStates[contractId]
    openNftPopup({
      title: `Collection Metadata — ${state?.symbol || 'NFT'}`,
      body: () => (
        <NftSetCollectionMetadataPopup
          onClose={() => popup?.closePopup?.()}
          onSuccess={refreshStates}
          aioha={aioha}
          contractId={contractId}
          collectionInfo={state}
        />
      ),
      width: '35vw',
    })
  }, [aioha, popup, collectionStates, refreshStates])

  // ===== Filter & Sort =====

  // Reset sort when switching tabs
  useEffect(() => {
    setSortCol(null)
    setSortDir('asc')
  }, [activeTab])

  const handleSort = useCallback((col) => {
    if (sortCol === col) {
      setSortDir((d) => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortCol(col)
      setSortDir('asc')
    }
  }, [sortCol])

  const uniqueCollections = useMemo(() => {
    const seen = new Map()
    for (const n of userNfts) {
      if (!seen.has(n.contractId)) seen.set(n.contractId, n.symbol || n.contractId.slice(0, 8))
    }
    return [...seen.entries()] // [[contractId, label], ...]
  }, [userNfts])

  const uniqueMinters = useMemo(() => {
    const set = new Set()
    for (const n of userNfts) { if (n.minter) set.add(n.minter) }
    return [...set].sort()
  }, [userNfts])

  const filteredSortedNfts = useMemo(() => {
    let rows = userNfts

    // Apply search
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      rows = rows.filter((n) => n.tokenId.toLowerCase().includes(q))
    }

    // Apply filters
    if (filterCollection) rows = rows.filter((n) => n.contractId === filterCollection)
    if (filterType === 'unique') rows = rows.filter((n) => n.isUnique)
    if (filterType === 'editioned') rows = rows.filter((n) => !n.isUnique)
    if (filterMinter) rows = rows.filter((n) => n.minter === filterMinter)
    const dateRangeMs = { '24h': 86400000, '7d': 604800000, '30d': 2592000000, '90d': 7776000000, '1y': 31536000000 }
    if (filterMintDate) {
      const cutoff = Date.now() - dateRangeMs[filterMintDate]
      rows = rows.filter((n) => n.mintDate && new Date(n.mintDate).getTime() >= cutoff)
    }
    if (filterReceivedDate) {
      const cutoff = Date.now() - dateRangeMs[filterReceivedDate]
      rows = rows.filter((n) => n.receivedDate && new Date(n.receivedDate).getTime() >= cutoff)
    }

    // Apply sort
    if (sortCol) {
      const sorted = [...rows]
      sorted.sort((a, b) => {
        let va, vb
        switch (sortCol) {
          case 'collection': va = a.symbol.toLowerCase(); vb = b.symbol.toLowerCase(); break
          case 'tokenId': va = a.tokenId.toLowerCase(); vb = b.tokenId.toLowerCase(); break
          case 'balance': va = a.balance; vb = b.balance; break
          case 'type': va = (a.templateId && a.tokenId !== a.templateId) ? 1 : 0; vb = (b.templateId && b.tokenId !== b.templateId) ? 1 : 0; break
          case 'minter': va = a.soulbound ? 1 : 0; vb = b.soulbound ? 1 : 0; break
          default: return 0
        }
        if (va < vb) return sortDir === 'asc' ? -1 : 1
        if (va > vb) return sortDir === 'asc' ? 1 : -1
        return 0
      })
      return sorted
    }

    return rows
  }, [userNfts, searchQuery, filterCollection, filterType, filterMinter, filterMintDate, filterReceivedDate, sortCol, sortDir])

  const SortHeader = ({ label, col }) => (
    <SortButton label={label} direction={sortCol === col ? sortDir : null} onClick={() => handleSort(col)} />
  )

  // ===== Shared tile components =====

  const CollectionTile = ({ contractId, onClick, actions, subtitle }) => {
    const state = collectionStates[contractId]
    const isInitialized = state?.isInit
    const symbol = (isInitialized && state.symbol) || '???'
    const name = isInitialized && state.name !== symbol ? state.name : null
    return (
      <NftCard
        image={collectionMetadata[contractId]?.icon}
        title={symbol}
        note={name}
        left={subtitle}
        flags={[!isInitialized && 'Not initialized', state?.paused && 'Paused']}
        actions={actions}
        onClick={onClick}
      />
    )
  }

  // ===== Render tabs =====

  // ===== Tiles view helpers =====

  const tilesCollectionData = useMemo(() => {
    const map = {}
    for (const n of filteredSortedNfts) {
      if (!map[n.contractId]) map[n.contractId] = { nfts: [], totalBalance: 0 }
      map[n.contractId].nfts.push(n)
      map[n.contractId].totalBalance += n.balance
    }
    return map
  }, [filteredSortedNfts])

  const selectedCollectionNfts = useMemo(() => {
    if (!tilesSelectedCollection) return []
    return filteredSortedNfts.filter((n) => n.contractId === tilesSelectedCollection)
  }, [tilesSelectedCollection, filteredSortedNfts])

  const renderTilesView = () => {
    if (!tilesSelectedCollection) {
      // Level 1: Collection tiles
      const contractIds = Object.keys(tilesCollectionData)
      return (
        <div className="col gap-2">
          <Breadcrumb path={[{ label: 'All collections' }]} end={countLabel(contractIds.length, 'collection')} />
          <CardGrid>
            {contractIds.map((contractId) => {
              const data = tilesCollectionData[contractId]
              return (
                <CollectionTile
                  key={contractId}
                  contractId={contractId}
                  onClick={() => setTilesSelectedCollection(contractId)}
                  subtitle={`${data.nfts.length} NFT${data.nfts.length !== 1 ? 's' : ''}`}
                />
              )
            })}
          </CardGrid>
        </div>
      )
    }

    const contractId = tilesSelectedCollection
    const state = collectionStates[contractId] || {}
    const symbol = state.symbol || '???'
    const baseUri = state.baseUri || ''
    // Filter out template NFTs, then group
    const nfts = selectedCollectionNfts.filter((n) => !(n.templateId && n.tokenId === n.templateId))

    // Group children by templateId — only form a group if >1 share the same template
    const tplBuckets = {}
    const noTemplate = []
    for (const n of nfts) {
      if (n.templateId) {
        if (!tplBuckets[n.templateId]) tplBuckets[n.templateId] = []
        tplBuckets[n.templateId].push(n)
      } else {
        noTemplate.push(n)
      }
    }
    const groups = {} // templateId -> children (only if >1)
    const standalone = [...noTemplate]
    for (const [tplId, children] of Object.entries(tplBuckets)) {
      if (children.length > 1) {
        children.sort((a, b) => a.tokenId.localeCompare(b.tokenId, undefined, { numeric: true }))
        groups[tplId] = children
      } else {
        standalone.push(...children)
      }
    }

    const getNftDisplayName = (n) => nftNames[`${n.contractId}:${n.tokenId}`] || n.tokenId

    const renderNftTile = (n) => {
      const key = `${n.contractId}:${n.tokenId}`
      return (
        <NftCard
          key={key}
          image={nftImageUrls[key] || (baseUri ? `${baseUri}${n.tokenId}` : null)}
          title={getNftDisplayName(n)}
          note={nftNames[key] && n.tokenId}
          left={n.isUnique ? 'Unique' : `${n.balance}/${n.maxSupply || n.supply}`}
          right={n.symbol}
          flags={[n.soulbound && 'Soulbound']}
          actions={
            <TokenActionMenu items={[
            { label: 'Send', icon: faPaperPlane, onClick: () => handleSendClick(n.contractId, n.tokenId, n.balance, n.isUnique), disabled: n.paused || n.soulbound },
            ...(!n.isUnique ? [{ label: 'Distribute', icon: faBoxesStacked, onClick: () => handleDistributeClick(n.contractId, n.tokenId, n.balance), disabled: n.paused || n.soulbound }] : []),
            { label: 'Burn', icon: faFire, onClick: () => handleBurnClick(n.contractId, n.tokenId, n.balance, n.isUnique), disabled: n.paused },
            { label: 'Approve Operator', icon: faHandshake, onClick: () => handleApprovalClick(n.contractId) },
            { label: 'Approve Token', icon: faKey, onClick: () => handleTokenApproveClick(n.contractId, n.tokenId, n.balance, n.isUnique) },
            { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(n.contractId) },
          ]} />
          }
          onClick={() => handleNftDetailClick(n)}
        />
      )
    }

    const renderTileGrid = (items, pgKey) => {
      const page = getPage(pgKey)
      const total = items.length
      const totalPages = Math.ceil(total / PAGE_SIZE)
      const visible = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
      return (
        <>
          {totalPages > 1 && <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />}
          <CardGrid>{visible.map(renderNftTile)}</CardGrid>
          {totalPages > 1 && <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />}
        </>
      )
    }

    const allCollections = {
      label: 'All collections',
      onClick: () => {
        setTilesSelectedCollection(null)
        setTilesSelectedTemplate(null)
      },
    }

    // ── Level 3: NFTs inside a template group ──
    if (tilesSelectedTemplate) {
      const children = groups[tilesSelectedTemplate] || []
      const tplName = nftNames[`${contractId}:${tilesSelectedTemplate}`] || tilesSelectedTemplate
      return (
        <div className="col gap-2">
          <Breadcrumb
            path={[allCollections, { label: symbol, onClick: () => setTilesSelectedTemplate(null) }, { label: tplName }]}
            end={countLabel(children.length, 'NFT')}
          />
          {children.length === 0
            ? <p className="dim">No NFTs in this group.</p>
            : renderTileGrid(children, `tile-tpl-${contractId}:${tilesSelectedTemplate}`)
          }
        </div>
      )
    }

    // ── Level 2: groups + standalone inside a collection ──
    const groupEntries = Object.entries(groups)
    // Build combined tile items: folder tiles for groups + NFT tiles for standalone
    const allItems = []

    // Folder tiles for groups
    for (const [tplId, children] of groupEntries) {
      const tplImgSrc = nftImageUrls[`${contractId}:${tplId}`] || (baseUri ? `${baseUri}${tplId}` : null)
      const tplName = nftNames[`${contractId}:${tplId}`] || tplId
      allItems.push({ type: 'group', tplId, children, tplImgSrc, tplName })
    }
    // Standalone NFT tiles
    for (const n of standalone) {
      allItems.push({ type: 'nft', nft: n })
    }

    const visibleCount = nfts.length

    return (
      <div className="col gap-2">
        <Breadcrumb path={[allCollections, { label: symbol }]} end={countLabel(visibleCount, 'NFT')} />
        {visibleCount === 0 ? (
          <p className="dim">No NFTs in this collection.</p>
        ) : (() => {
          const page = getPage(`tile-l2-${contractId}`)
          const total = allItems.length
          const totalPages = Math.ceil(total / PAGE_SIZE)
          const visible = allItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
          return (
            <>
              {totalPages > 1 && <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(`tile-l2-${contractId}`, p)} />}
              <CardGrid>
                {visible.map((item) => {
                  if (item.type === 'group') {
                    return (
                      <NftCard
                        key={`grp-${item.tplId}`}
                        image={item.tplImgSrc}
                        stack={item.children.length}
                        title={item.tplName}
                        left={countLabel(item.children.length, 'NFT')}
                        actions={
                          <TokenActionMenu items={[
                            { label: 'Batch Transfer', icon: faBoxesStacked, onClick: () => handleBatchTransferClick(contractId, item.children) },
                            { label: 'Batch Burn', icon: faLayerGroup, onClick: () => handleBurnBatchClick(contractId, item.children) },
                          ]} />
                        }
                        onClick={() => setTilesSelectedTemplate(item.tplId)}
                      />
                    )
                  }
                  return renderNftTile(item.nft)
                })}
              </CardGrid>
              {totalPages > 1 && <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(`tile-l2-${contractId}`, p)} />}
            </>
          )
        })()}
      </div>
    )
  }

  const renderYourNftsTab = () => {
    if (!user) return <p className="dim">Log in to see your NFTs.</p>
    if (loading || loadingNfts) {
      return <Loading>Loading NFTs...</Loading>
    }
    if (userNfts.length === 0) {
      return <p className="dim">No NFTs found.</p>
    }

    const hasActiveFilters = filterCollection || filterType || filterMinter || filterMintDate || filterReceivedDate

    return (
      <div className="col gap-1">
        <ListToolbar
          search={searchQuery}
          onSearch={(text) => { setSearchQuery(text); setPageIndexes({}) }}
          filtersOpen={showFilters}
          onToggleFilters={() => setShowFilters((open) => !open)}
          hasFilters={Boolean(hasActiveFilters)}
          onClearFilters={() => { setFilterCollection(''); setFilterType(''); setFilterMinter(''); setFilterMintDate(''); setFilterReceivedDate('') }}
          count={`${filteredSortedNfts.length}${filteredSortedNfts.length !== userNfts.length ? ` / ${userNfts.length}` : ''} NFTs`}
          view={nftViewMode}
          onView={(view) => {
            setNftViewMode(view)
            if (view === 'table') { setTilesSelectedCollection(null); setTilesSelectedTemplate(null) }
          }}
        />
        {showFilters && (
          <FilterBar>
            <FilterSelect label="Collection" value={filterCollection} onChange={setFilterCollection} options={uniqueCollections.map(([value, label]) => ({ value, label }))} />
            <FilterSelect label="Type" value={filterType} onChange={setFilterType} options={TYPE_OPTIONS} />
            <FilterSelect label="Minter" value={filterMinter} onChange={setFilterMinter} options={uniqueMinters.map((m) => ({ value: m, label: m.replace('hive:', '') }))} />
            <FilterSelect label="Mint date" value={filterMintDate} onChange={setFilterMintDate} options={DATE_OPTIONS} />
            <FilterSelect label="Received" value={filterReceivedDate} onChange={setFilterReceivedDate} options={DATE_OPTIONS} />
          </FilterBar>
        )}

        {nftViewMode === 'tiles' ? renderTilesView() : (
          <>
            {/* Table */}
            <DataTable
              headers={[
                { label: <SortHeader label="Token ID" col="tokenId" />, style: {} },
                { label: <SortHeader label="Properties" col="type" />, style: {} },
                { label: <SortHeader label="Soulbound" col="minter" />, style: {} },
                '',
              ]}
              rows={(() => {
                // Group by collection, then by templateId within each collection
                const collections = {}
                for (const n of filteredSortedNfts) {
                  if (!collections[n.contractId]) collections[n.contractId] = []
                  collections[n.contractId].push(n)
                }

                const nftRow = (n, indent) => ({
                  key: `${n.contractId}-${n.tokenId}`,
                  onClick: () => handleNftDetailClick(n),
                  cells: [
                    {
                      content: (
                        <span className="flex items-center gap-1" style={{ paddingLeft: indent ? '1.2rem' : 0 }}>
                          <NftImage contractId={n.contractId} tokenId={n.tokenId} nftImageUrls={nftImageUrls} baseUri={collectionStates[n.contractId]?.baseUri} mode="avatar" />
                          {n.tokenId}
                          {!n.isUnique && n.balance > 0 && <span className="dim">({n.balance})</span>}
                        </span>
                      ),
                      style: indent ? { color: 'var(--dim)' } : {},
                    },
                    {
                      content: n.templateId && n.tokenId !== n.templateId ? 'Inherited' : 'Own',
                      style: { color: n.templateId && n.tokenId !== n.templateId ? 'var(--dim)' : 'var(--accent)' },
                    },
                    {
                      content: n.soulbound ? 'Yes' : 'No',
                      style: { color: n.soulbound ? 'var(--accent)' : 'var(--dim)' },
                    },
                    {
                      content: (
                        <TokenActionMenu items={[
                          { label: 'Send', icon: faPaperPlane, onClick: () => handleSendClick(n.contractId, n.tokenId, n.balance, n.isUnique), disabled: n.paused || n.soulbound },
                          ...(!n.isUnique ? [{ label: 'Distribute', icon: faBoxesStacked, onClick: () => handleDistributeClick(n.contractId, n.tokenId, n.balance), disabled: n.paused || n.soulbound }] : []),
                          { label: 'Burn', icon: faFire, onClick: () => handleBurnClick(n.contractId, n.tokenId, n.balance, n.isUnique), disabled: n.paused },
                          { label: 'Approve Operator', icon: faHandshake, onClick: () => handleApprovalClick(n.contractId) },
                          { label: 'Approve Token', icon: faKey, onClick: () => handleTokenApproveClick(n.contractId, n.tokenId, n.balance, n.isUnique) },
                          { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(n.contractId) },
                        ]} />
                      ),
                    },
                  ],
                })

                const nftTableRows = []
                for (const [contractId, nfts] of Object.entries(collections)) {
                  const state = collectionStates[contractId]
                  const collKey = `col:${contractId}`
                  const isCollExp = expandedGroups[collKey] !== false // default expanded
                  const collName = state?.name || nfts[0]?.symbol || contractId.slice(0, 12) + '…'
                  const collSymbol = state?.symbol || nfts[0]?.symbol || '???'

                  // Collection header row
                  const collIconUrl = collectionMetadata[contractId]?.icon || null
                  nftTableRows.push({
                    key: collKey,
                    cells: [
                      {
                        content: (
                          <span className="flex items-center gap-1 pointer">
                            <span onClick={() => setExpandedGroups((prev) => ({ ...prev, [collKey]: !(prev[collKey] !== false) }))}>
                              <FontAwesomeIcon icon={isCollExp ? faChevronDown : faChevronRight} style={{ width: '10px' }} />
                            </span>
                            {collIconUrl && <NftImage src={collIconUrl} mode="avatar" />}
                            <span onClick={() => handleCollectionInfoClick(contractId)} className="pointer bright">
                              {collSymbol}
                            </span>
                            <span className="dim">
                              {collName !== collSymbol ? collName : ''}
                            </span>
                            <span className="dim">({nfts.length})</span>
                          </span>
                        ),
                        style: { color: nfts[0]?.paused ? 'var(--dim)' : 'var(--accent)' },
                        colSpan: 4,
                      },
                    ],
                  })

                  if (!isCollExp) continue

                  // Within collection, group by templateId
                  const templateGroups = {}
                  const standalone = []
                  for (const n of nfts) {
                    if (n.templateId) {
                      const gk = `${contractId}:${n.templateId}`
                      if (!templateGroups[gk]) templateGroups[gk] = { template: null, children: [] }
                      if (n.tokenId === n.templateId) templateGroups[gk].template = n
                      else templateGroups[gk].children.push(n)
                    } else {
                      standalone.push(n)
                    }
                  }

                  for (const [gk, group] of Object.entries(templateGroups)) {
                    if (!group.template) {
                      for (const c of group.children) nftTableRows.push(nftRow(c, true))
                      continue
                    }
                    const isExp = !!expandedGroups[gk]
                    const totalCount = 1 + group.children.length
                    // Template group header
                    nftTableRows.push({
                      key: `nft-group-${gk}`,
                      cells: [
                        {
                          content: (
                            <span onClick={() => setExpandedGroups((prev) => ({ ...prev, [gk]: !prev[gk] }))} className="flex items-center gap-1 pointer" style={{ paddingLeft: '1.2rem' }}>
                              <NftImage contractId={contractId} tokenId={group.template.tokenId} nftImageUrls={nftImageUrls} baseUri={state?.baseUri} mode="avatar" />
                              <FontAwesomeIcon icon={isExp ? faChevronDown : faChevronRight} style={{ width: '10px' }} />
                              {group.template.tokenId}
                              <span className="dim">({totalCount})</span>
                            </span>
                          ),
                        },
                        { content: 'Own', style: { color: 'var(--accent)' } },
                        {
                          content: group.template.soulbound ? 'Yes' : 'No',
                          style: { color: group.template.soulbound ? 'var(--accent)' : 'var(--dim)' },
                        },
                        {
                          content: (
                            <TokenActionMenu items={[
                              { label: 'Batch Transfer', icon: faBoxesStacked, onClick: () => handleBatchTransferClick(contractId, group.children), disabled: group.template.paused },
                              { label: 'Batch Burn', icon: faLayerGroup, onClick: () => handleBurnBatchClick(contractId, group.children), disabled: group.template.paused },
                              { label: 'Approve Operator', icon: faHandshake, onClick: () => handleApprovalClick(contractId) },
                              { label: 'Approve Token', icon: faKey, onClick: () => handleTokenApproveClick(contractId) },
                              { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(contractId) },
                            ]} />
                          ),
                        },
                      ],
                    })
                    if (isExp) {
                      group.children.sort((a, b) => a.tokenId.localeCompare(b.tokenId, undefined, { numeric: true }))
                      const pgKey = `nft-grp-${gk}`
                      const page = getPage(pgKey)
                      const total = group.children.length
                      const totalPages = Math.ceil(total / PAGE_SIZE)
                      const visible = group.children.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                      if (totalPages > 1) nftTableRows.push({ key: `pg-top-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
                      for (const c of visible) nftTableRows.push(nftRow(c, true))
                      if (totalPages > 1) nftTableRows.push({ key: `pg-bot-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
                    }
                  }
                  {
                    const pgKey = `nft-sa-${contractId}`
                    const page = getPage(pgKey)
                    const total = standalone.length
                    const totalPages = Math.ceil(total / PAGE_SIZE)
                    const visible = standalone.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                    if (totalPages > 1) nftTableRows.push({ key: `pg-top-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
                    for (const n of visible) nftTableRows.push(nftRow(n, true))
                    if (totalPages > 1) nftTableRows.push({ key: `pg-bot-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
                  }
                }
                return nftTableRows
              })()}
            />
          </>
        )}
      </div>
    )
  }

  const renderYourCollectionsTab = () => {
    if (!user) return <p className="dim">Log in to see your NFT collections.</p>
    if (loading || loadingNfts) {
      return <Loading>Loading collections...</Loading>
    }

    const ownedCollections = userCollections.filter((c) => {
      const state = collectionStates[c.id]
      if (!state) return true
      return state.owner === hiveAccount
    })

    // Build mints grouped by collection
    let filteredMints = mintedTokens
    if (mintSearchQuery) {
      const q = mintSearchQuery.toLowerCase()
      filteredMints = filteredMints.filter((m) => m.tokenId.toLowerCase().includes(q))
    }
    if (mintFilterType === 'unique') filteredMints = filteredMints.filter((m) => m.isUnique)
    if (mintFilterType === 'editioned') filteredMints = filteredMints.filter((m) => !m.isUnique)
    if (mintFilterSoulbound === 'yes') filteredMints = filteredMints.filter((m) => m.soulbound)
    if (mintFilterSoulbound === 'no') filteredMints = filteredMints.filter((m) => !m.soulbound)
    const hasMintFilters = mintFilterType || mintFilterSoulbound
    const mintsByContract = {}
    for (const m of filteredMints) {
      if (!mintsByContract[m.contractId]) mintsByContract[m.contractId] = []
      mintsByContract[m.contractId].push(m)
    }

    const collectionActions = (contractId) => {
      const state = collectionStates[contractId]
      const isInitialized = state?.isInit
      if (!isInitialized) {
        return <TokenActionMenu items={[
          { label: 'Initialize', icon: faRocket, onClick: () => handleInitClick(contractId) },
        ]} />
      }
      return <TokenActionMenu items={[
        { label: 'Mint', icon: faHammer, onClick: () => handleMintClick(contractId), disabled: state.paused },
        { label: 'Mint Series', icon: faListOl, onClick: () => handleMintSeriesClick(contractId), disabled: state.paused },
        { label: 'Set Base URI', icon: faGlobe, onClick: () => handleSetBaseUriClick(contractId) },
        { label: 'Set Collection Metadata', icon: faFileLines, onClick: () => handleSetCollectionMetadataClick(contractId) },
        { label: state.paused ? 'Unpause' : 'Pause', icon: state.paused ? faPlay : faPause, onClick: () => handlePauseToggle(contractId, state.paused) },
        { label: 'Transfer Ownership', icon: faUserShield, onClick: () => handleChangeOwnerClick(contractId) },
        { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(contractId) },
      ]} />
    }

    const toggleGroup = (groupKey) => {
      setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }))
    }

    const mintRow = (m, indent) => ({
      key: `${m.contractId}-${m.tokenId}`,
      onClick: () => handleNftDetailClick(m),
      cells: [
        {
          content: (
            <span className="flex items-center gap-1" style={{ paddingLeft: indent ? '1.2rem' : 0 }}>
              <NftImage contractId={m.contractId} tokenId={m.tokenId} nftImageUrls={nftImageUrls} baseUri={collectionStates[m.contractId]?.baseUri} mode="avatar" />
              {m.tokenId}
              {!m.isUnique && m.supply > 0 && <span className="dim">({m.supply})</span>}
            </span>
          ),
          style: indent ? { color: 'var(--dim)' } : {},
        },
        {
          content: m.templateId && m.tokenId !== m.templateId ? 'Inherited' : 'Own',
          style: { color: m.templateId && m.tokenId !== m.templateId ? 'var(--dim)' : 'var(--accent)' },
        },
        {
          content: m.soulbound ? 'Yes' : 'No',
          style: { color: m.soulbound ? 'var(--accent)' : 'var(--dim)' },
        },
        {
          content: (
            <TokenActionMenu items={[
              { label: 'Mint', icon: faHammer, onClick: () => handleMintMoreClick(m.contractId, m.tokenId, !m.isUnique), disabled: m.paused || m.isUnique },
              { label: 'Send', icon: faPaperPlane, onClick: () => handleSendClick(m.contractId, m.tokenId, m.balance || m.supply, m.isUnique), disabled: m.paused || (m.tokenId === m.templateId) },
              ...(!m.isUnique ? [{ label: 'Distribute', icon: faBoxesStacked, onClick: () => handleDistributeClick(m.contractId, m.tokenId, m.balance || m.supply), disabled: m.paused || (m.tokenId === m.templateId) }] : []),
              { label: 'Set Properties', icon: faTags, onClick: () => handleSetPropertiesClick(m.contractId, m.tokenId, m.templateId, m.hasProperties) },
              { label: 'Set Token URI', icon: faLink, onClick: () => handleSetUriClick(m.contractId) },
              { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(m.contractId) },
            ]} />
          ),
        },
      ],
    })

    const rows = []
    // Build rows for each owned collection
    for (const c of ownedCollections) {
      const contractId = c.id
      const state = collectionStates[contractId]
      const isInitialized = state?.isInit
      const collKey = `mint-col:${contractId}`
      const isCollExp = expandedGroups[collKey] !== false
      const collSymbol = (isInitialized && state.symbol) || '???'
      const collName = (isInitialized && state.name) || c.name || ''
      const mints = mintsByContract[contractId] || []
      const collIcon = collectionMetadata[contractId]?.icon || null
      const mintCount = mints.length
      const tokenCount = isInitialized ? state.tokenCount : 0

      // Collection header row
      rows.push({
        key: collKey,
        cells: [
          {
            content: (
              <span className="flex items-center gap-1">
                <span onClick={() => setExpandedGroups((prev) => ({ ...prev, [collKey]: !(prev[collKey] !== false) }))} className="pointer">
                  <FontAwesomeIcon icon={isCollExp ? faChevronDown : faChevronRight} style={{ width: '10px' }} />
                </span>
                {collIcon
                  ? <NftImage src={collIcon} mode="avatar" />
                  : <FontAwesomeIcon icon={state?.paused ? faPause : faImage} style={{ opacity: state?.paused ? 0.6 : 0.5 }} />
                }
                <span onClick={() => handleCollectionInfoClick(contractId)} className="pointer bright">
                  {collSymbol}
                </span>
                {collName && collName !== collSymbol && <span className="dim">{collName}</span>}
                <span className="dim">
                  ({mintCount}{isInitialized ? ` / ${tokenCount} tokens` : ''})
                </span>
              </span>
            ),
            style: { color: state?.paused ? 'var(--dim)' : 'var(--accent)' },
            colSpan: 3,
          },
          { content: collectionActions(contractId) },
        ],
      })

      if (!isCollExp) continue

      if (!isInitialized) {
        rows.push({ key: `${collKey}-empty`, cells: [{ content: <div className="flex justify-center items-center p-4 w-full"><Button small onClick={() => handleInitClick(contractId)}>Initialize</Button></div>, colSpan: 4 }] })
        continue
      }

      if (mints.length === 0) {
        rows.push({ key: `${collKey}-empty`, cells: [{ content: <span className="dim" style={{ paddingLeft: '1.2rem' }}>No tokens minted yet</span>, colSpan: 4 }] })
        continue
      }

      // Within collection, group by templateId
      const templateGroups = {}
      const standalone = []
      for (const m of mints) {
        if (m.templateId) {
          const gk = `${contractId}:${m.templateId}`
          if (!templateGroups[gk]) templateGroups[gk] = { template: null, children: [] }
          if (m.tokenId === m.templateId) templateGroups[gk].template = m
          else templateGroups[gk].children.push(m)
        } else {
          standalone.push(m)
        }
      }
      for (const [key, group] of Object.entries(templateGroups)) {
        group.children.sort((a, b) => a.tokenId.localeCompare(b.tokenId, undefined, { numeric: true }))
        if (!group.template) {
          standalone.push(...group.children)
          delete templateGroups[key]
        }
      }

      for (const [groupKey, group] of Object.entries(templateGroups)) {
        const isExpanded = !!expandedGroups[groupKey]
        const totalCount = 1 + group.children.length
        rows.push({
          key: `group-${groupKey}`,
          cells: [
            {
              content: (
                <span onClick={() => toggleGroup(groupKey)} className="flex items-center gap-1 pointer" style={{ paddingLeft: '1.2rem' }}>
                  <NftImage contractId={contractId} tokenId={group.template.tokenId} nftImageUrls={nftImageUrls} baseUri={state?.baseUri} mode="avatar" />
                  <FontAwesomeIcon icon={isExpanded ? faChevronDown : faChevronRight} style={{ width: '10px' }} />
                  {group.template.tokenId}
                  <span className="dim">({totalCount})</span>
                </span>
              ),
            },
            { content: 'Own', style: { color: 'var(--accent)' } },
            {
              content: group.template.soulbound ? 'Yes' : 'No',
              style: { color: group.template.soulbound ? 'var(--accent)' : 'var(--dim)' },
            },
            {
              content: (
                <TokenActionMenu items={[
                  { label: 'Mint', icon: faHammer, onClick: () => handleMintMoreClick(contractId, group.template.tokenId, !group.template.isUnique), disabled: group.template.paused },
                  { label: 'Mint Series', icon: faListOl, onClick: () => handleMintSeriesForTemplate(contractId, group.template.tokenId), disabled: group.template.paused },
                  { label: 'Batch Transfer', icon: faBoxesStacked, onClick: () => handleBatchTransferClick(contractId, group.children), disabled: group.template.paused },
                  { label: 'Batch Burn', icon: faLayerGroup, onClick: () => handleBurnBatchClick(contractId, group.children), disabled: group.template.paused },
                  { label: 'Set Properties', icon: faTags, onClick: () => handleSetPropertiesClick(contractId, group.template.tokenId, group.template.templateId, group.template.hasProperties) },
                  { label: 'Set Token URI', icon: faLink, onClick: () => handleSetUriClick(contractId) },
                  { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(contractId) },
                ]} />
              ),
            },
          ],
        })
        if (isExpanded) {
          const pgKey = `mint-grp-${groupKey}`
          const page = getPage(pgKey)
          const total = group.children.length
          const totalPages = Math.ceil(total / PAGE_SIZE)
          const visible = group.children.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
          if (totalPages > 1) rows.push({ key: `pg-top-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
          for (const child of visible) rows.push(mintRow(child, true))
          if (totalPages > 1) rows.push({ key: `pg-bot-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
        }
      }
      {
        const pgKey = `mint-sa-${contractId}`
        const page = getPage(pgKey)
        const total = standalone.length
        const totalPages = Math.ceil(total / PAGE_SIZE)
        const visible = standalone.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
        if (totalPages > 1) rows.push({ key: `pg-top-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
        for (const m of visible) rows.push(mintRow(m, true))
        if (totalPages > 1) rows.push({ key: `pg-bot-${pgKey}`, cells: [{ content: <PageSelector page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />, colSpan: 4 }] })
      }
    }

    return (
      <div className="col gap-1">
        <ListToolbar
          start={<Button small variant="primary" onClick={handleDeployClick} title="Create your own NFT contract">Create</Button>}
          search={mintSearchQuery}
          onSearch={(text) => { setMintSearchQuery(text); setPageIndexes({}) }}
          filtersOpen={showMintFilters}
          onToggleFilters={() => setShowMintFilters((open) => !open)}
          hasFilters={Boolean(hasMintFilters)}
          onClearFilters={() => { setMintFilterType(''); setMintFilterSoulbound('') }}
          view={mintViewMode}
          onView={(view) => {
            setMintViewMode(view)
            if (view === 'table') { setMintTilesSelectedCollection(null); setMintTilesSelectedTemplate(null) }
          }}
        />
        {showMintFilters && (
          <FilterBar>
            <FilterSelect label="Type" value={mintFilterType} onChange={setMintFilterType} options={TYPE_OPTIONS} />
            <FilterSelect
              label="Soulbound"
              value={mintFilterSoulbound}
              onChange={setMintFilterSoulbound}
              options={[{ value: 'yes', label: 'Non-transferable' }, { value: 'no', label: 'Transferable' }]}
            />
          </FilterBar>
        )}
        {ownedCollections.length === 0 ? (
          <p className="dim">You haven't created any NFT collections yet.</p>
        ) : mintViewMode === 'tiles' ? (() => {
          const renderMintNftTile = (m) => {
            const key = `${m.contractId}:${m.tokenId}`
            const baseUri = collectionStates[m.contractId]?.baseUri
            const isTemplate = m.tokenId === m.templateId
            return (
              <NftCard
                key={key}
                image={nftImageUrls[key] || (baseUri ? `${baseUri}${m.tokenId}` : null)}
                title={nftNames[key] || m.tokenId}
                note={nftNames[key] && m.tokenId}
                left={m.isUnique ? 'Unique' : `${m.supply}/${m.maxSupply || m.supply}`}
                right={m.symbol}
                flags={[m.soulbound && 'Soulbound']}
                actions={
                  <TokenActionMenu items={[
                    { label: 'Mint', icon: faHammer, onClick: () => handleMintMoreClick(m.contractId, m.tokenId, !m.isUnique), disabled: m.paused || m.isUnique },
                    { label: 'Send', icon: faPaperPlane, onClick: () => handleSendClick(m.contractId, m.tokenId, m.balance || m.supply, m.isUnique), disabled: m.paused || isTemplate },
                    ...(!m.isUnique ? [{ label: 'Distribute', icon: faBoxesStacked, onClick: () => handleDistributeClick(m.contractId, m.tokenId, m.balance || m.supply), disabled: m.paused || isTemplate }] : []),
                    { label: 'Burn', icon: faFire, onClick: () => handleBurnClick(m.contractId, m.tokenId, m.balance || m.supply, m.isUnique), disabled: m.paused },
                    { label: 'Set Properties', icon: faTags, onClick: () => handleSetPropertiesClick(m.contractId, m.tokenId, m.templateId, m.hasProperties) },
                    { label: 'Set Token URI', icon: faLink, onClick: () => handleSetUriClick(m.contractId) },
                    { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(m.contractId) },
                  ]} />
                }
                onClick={() => handleNftDetailClick(m)}
              />
            )
          }

          const allCollections = {
            label: 'All collections',
            onClick: () => {
              setMintTilesSelectedCollection(null)
              setMintTilesSelectedTemplate(null)
            },
          }

          const renderTileGrid = (items, pgKey) => {
            const pg = getPage(pgKey)
            const tot = items.length
            const tp = Math.ceil(tot / PAGE_SIZE)
            const vis = items.slice(pg * PAGE_SIZE, (pg + 1) * PAGE_SIZE)
            return (
              <>
                {tp > 1 && <PageSelector page={pg} totalPages={tp} total={tot} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />}
                <CardGrid>{vis.map(renderMintNftTile)}</CardGrid>
                {tp > 1 && <PageSelector page={pg} totalPages={tp} total={tot} pageSize={PAGE_SIZE} onPageChange={(p) => setPage(pgKey, p)} />}
              </>
            )
          }

          // ── Level 3: children of a selected template ──
          if (mintTilesSelectedCollection && mintTilesSelectedTemplate) {
            const contractId = mintTilesSelectedCollection
            const templateId = mintTilesSelectedTemplate
            const state = collectionStates[contractId] || {}
            const collSymbol = (state.isInit && state.symbol) || '???'
            const mints = mintsByContract[contractId] || []
            const children = mints.filter((m) => m.templateId === templateId && m.tokenId !== templateId)
            children.sort((a, b) => a.tokenId.localeCompare(b.tokenId, undefined, { numeric: true }))

            return (
              <div className="col gap-2">
                <Breadcrumb
                  path={[allCollections, { label: collSymbol, onClick: () => setMintTilesSelectedTemplate(null) }, { label: templateId }]}
                  end={countLabel(children.length, 'NFT')}
                />
                {children.length === 0
                  ? <p className="dim">No child tokens for this template.</p>
                  : renderTileGrid(children, `mtile-tpl-${contractId}:${templateId}`)
                }
              </div>
            )
          }

          // ── Level 2: templates + standalone inside a collection ──
          if (mintTilesSelectedCollection) {
            const contractId = mintTilesSelectedCollection
            const state = collectionStates[contractId] || {}
            const isInitialized = state.isInit
            const collSymbol = (isInitialized && state.symbol) || '???'
            const mints = mintsByContract[contractId] || []
            const baseUri = state.baseUri || ''

            // group by template
            const tplGroups = {}
            const standalone = []
            for (const m of mints) {
              if (m.templateId) {
                const gk = m.templateId
                if (!tplGroups[gk]) tplGroups[gk] = { template: null, children: [] }
                if (m.tokenId === m.templateId) tplGroups[gk].template = m
                else tplGroups[gk].children.push(m)
              } else {
                standalone.push(m)
              }
            }
            for (const [key, group] of Object.entries(tplGroups)) {
              group.children.sort((a, b) => a.tokenId.localeCompare(b.tokenId, undefined, { numeric: true }))
              if (!group.template) { standalone.push(...group.children); delete tplGroups[key] }
            }

            // Build tile items: template "folder" tiles + standalone NFT tiles
            const templateEntries = Object.entries(tplGroups)

            return (
              <div className="col gap-2">
                <Breadcrumb path={[allCollections, { label: collSymbol }]} end={collectionActions(contractId)} />
                {!isInitialized ? (
                  <div className="flex justify-center items-center p-4"><Button small onClick={() => handleInitClick(contractId)}>Initialize</Button></div>
                ) : mints.length === 0 ? (
                  <p className="dim">No tokens minted yet.</p>
                ) : (
                  <CardGrid>
                    {/* Template folder tiles */}
                    {templateEntries.map(([tplId, group]) => {
                      const tplImg = nftImageUrls[`${contractId}:${tplId}`] || (baseUri ? `${baseUri}${tplId}` : null)
                      const childCount = group.children.length
                      return (
                        <NftCard
                          key={`tpl-${tplId}`}
                          image={tplImg}
                          stack={childCount}
                          title={tplId}
                          left={`Template, ${childCount} child${childCount === 1 ? '' : 'ren'}`}
                          actions={group.template && (
                            <TokenActionMenu items={[
                                { label: 'Mint', icon: faHammer, onClick: () => handleMintMoreClick(contractId, tplId, !group.template.isUnique), disabled: group.template.paused },
                                { label: 'Mint Series', icon: faListOl, onClick: () => handleMintSeriesForTemplate(contractId, tplId), disabled: group.template.paused },
                                { label: 'Batch Transfer', icon: faBoxesStacked, onClick: () => handleBatchTransferClick(contractId, group.children), disabled: group.template.paused },
                                { label: 'Batch Burn', icon: faLayerGroup, onClick: () => handleBurnBatchClick(contractId, group.children), disabled: group.template.paused },
                                { label: 'Set Properties', icon: faTags, onClick: () => handleSetPropertiesClick(contractId, tplId, group.template.templateId, group.template.hasProperties) },
                                { label: 'Set Token URI', icon: faLink, onClick: () => handleSetUriClick(contractId) },
                                { label: 'History', icon: faClockRotateLeft, onClick: () => handleHistoryClick(contractId) },
                              ]} />
                          )}
                          onClick={() => setMintTilesSelectedTemplate(tplId)}
                        />
                      )
                    })}
                    {/* Standalone NFT tiles */}
                    {standalone.map(renderMintNftTile)}
                  </CardGrid>
                )}
              </div>
            )
          }

          // ── Level 1: collection tiles ──
          return (
            <div className="col gap-2">
              <Breadcrumb path={[{ label: 'All collections' }]} end={countLabel(ownedCollections.length, 'collection')} />
              <CardGrid>
                {ownedCollections.map((c) => {
                  const contractId = c.id
                  const mints = mintsByContract[contractId] || []
                  const state = collectionStates[contractId]
                  const isInitialized = state?.isInit
                  const tokenCount = isInitialized ? state.tokenCount : 0
                  return (
                    <CollectionTile
                      key={contractId}
                      contractId={contractId}
                      onClick={() => setMintTilesSelectedCollection(contractId)}
                      actions={collectionActions(contractId)}
                      subtitle={`${mints.length} minted${isInitialized ? ` / ${tokenCount} tokens` : ''}`}
                    />
                  )
                })}
              </CardGrid>
            </div>
          )
        })() : (
          <DataTable
            headers={[
              { label: <SortHeader label="Token ID" col="tokenId" /> },
              { label: <SortHeader label="Properties" col="type" /> },
              { label: <SortHeader label="Soulbound" col="soulbound" /> },
              '',
            ]}
            rows={rows}
          />
        )}
      </div>
    )
  }

  return (
    <div className="col gap-3">
      <Tabs
        tabs={[
          { id: TABS.YOUR_NFTS, label: 'Your NFTs' },
          { id: TABS.YOUR_COLLECTIONS, label: 'Your Collections' },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />
      {activeTab === TABS.YOUR_NFTS ? renderYourNftsTab() : renderYourCollectionsTab()}
    </div>
  )
}
