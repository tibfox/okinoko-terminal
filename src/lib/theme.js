// The theme is one accent colour. styles/tokens.css derives every other shade.

export const DEFAULT_ACCENT = '#ffb000'

export const ACCENTS = [
  { label: 'Amber', value: DEFAULT_ACCENT },
  { label: 'Green', value: '#33ff66' },
  { label: 'Ice', value: '#9fd4ff' },
  { label: 'Coral', value: '#ff8a5c' },
  { label: 'White', value: '#e8e4da' },
]

const STORAGE_KEY = 'okinoko_accent'
const MIN_CONTRAST = 6

const HEX = /^#[0-9a-f]{6}$/i

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrastOnBlack = (rgb) => (luminance(rgb) + 0.05) / 0.05

/**
 * Lighten a picked colour until it can be read on the near-black screen, so
 * dark blue or black cannot make the whole terminal unreadable.
 */
export function readableAccent(hex) {
  if (!HEX.test(hex || '')) return DEFAULT_ACCENT
  let rgb = toRgb(hex)
  while (contrastOnBlack(rgb) < MIN_CONTRAST) {
    rgb = rgb.map((c) => c + (255 - c) * 0.08 + 0.5)
  }
  return toHex(rgb.map((c) => Math.min(255, c)))
}

export function getSavedAccent() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return HEX.test(saved || '') ? saved : DEFAULT_ACCENT
  } catch {
    return DEFAULT_ACCENT
  }
}

export function applyAccent(hex) {
  document.documentElement.style.setProperty('--accent', readableAccent(hex))
}

export function saveAccent(hex) {
  applyAccent(hex)
  try {
    if (hex === DEFAULT_ACCENT) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, hex)
  } catch {
    // Private mode: the colour still applies for this visit.
  }
}
