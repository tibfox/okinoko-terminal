// Compare usernames case-insensitively
export const sameUser = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()

// Cookie helpers for DAO group collapse state
export const getDaoGroupCollapseFromCookie = () => {
  if (typeof document === 'undefined') return { creator: false, member: false, public: false }
  const match = (document.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('daoGroupCollapse='))
  if (!match) return { creator: false, member: false, public: false }
  try {
    return JSON.parse(decodeURIComponent(match.split('=')[1] || '{}'))
  } catch {
    return { creator: false, member: false, public: false }
  }
}

// Cookie helper for DAO filter
export const getDaoFilterFromCookie = () => {
  if (typeof document === 'undefined') return 'all'
  const match = (document.cookie || '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('daoRelationFilter='))
  if (!match) return 'all'
  const val = decodeURIComponent(match.split('=')[1] || '')
  return ALLOWED_DAO_FILTERS.includes(val) ? val : 'all'
}

// Constants
export const PIE_COLORS = ['var(--accent)', 'var(--info)', 'var(--ok)', 'var(--alt)', 'var(--err)', 'var(--bright)', 'var(--line-strong)']
export const ALLOWED_DAO_FILTERS = ['all', 'created', 'member', 'viewer']

// Parse semicolon-separated options
export const parseOptions = (str) =>
  (str || '')
    .split(';')
    .map((o) => o.trim())
    .filter(Boolean)

// Check if proposal is closed
export const isClosedProposal = (p) => {
  const state = (p.state || '').toLowerCase()
  return Boolean(p.result) || state === 'closed' || state === 'executed' || state === 'completed' || state === 'ready' || state === 'failed'
}

// Format number to 3 decimal places
export const formatNumber = (val) => {
  const num = Number(val)
  if (!Number.isFinite(num)) return null
  return num.toFixed(3)
}
