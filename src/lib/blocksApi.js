import { getNetworkConfigFromCookie } from '../components/terminal/providers/NetworkTypeProvider.jsx'

const BASE_URL = getNetworkConfigFromCookie().blocksBackend

export const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const getJson = async (path) => {
  const response = await fetch(`${BASE_URL}${path}`)
  if (!response.ok) {
    throw new Error(`Blocks backend answered ${response.status}`)
  }
  return response.json()
}

export const blockId = (block) => toFiniteNumber(block?.be_info?.block_id)

export async function fetchHeadHeight() {
  const props = await getJson('/props')
  for (const key of ['l2_block_height', 'l2BlockHeight', 'last_irreversible_block_num', 'last_block_id']) {
    const height = toFiniteNumber(props?.[key])
    if (height != null) return height
  }
  throw new Error('Unable to determine latest L2 block height')
}

/** The latest `count` blocks, newest first. */
export async function fetchLatestBlocks(count) {
  const height = await fetchHeadHeight()
  const query = new URLSearchParams({ last_block_id: String(height), count: String(count) })
  const payload = await getJson(`/blocks?${query}`)
  const blocks = Array.isArray(payload) ? payload : []
  return blocks.sort((a, b) => (blockId(b) ?? 0) - (blockId(a) ?? 0))
}

export function blockTime(block) {
  const value = block?.be_info?.ts ?? block?.ts
  if (!value) return null
  const date =
    typeof value === 'number'
      ? new Date(value > 1e12 ? value : value * 1000)
      : new Date(value.endsWith('Z') ? value : `${value}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}
