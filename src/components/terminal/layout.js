/*
 * Window layout maths. No DOM, no state.
 *
 * A window rectangle is stored as fractions of the desktop area ({ x, y, w, h },
 * all 0..1), so layouts survive a resize and move between screens unchanged.
 * Pixels only exist while drawing or dragging.
 */

export const GUTTER = 12
export const SNAP = 10

export const WINDOWS = {
  primary: { label: 'Main', minWidth: 460, minHeight: 380 },
  'aux-monitor': { label: 'Monitor', minWidth: 300, minHeight: 220 },
  'tx-monitor': { label: 'Tx', minWidth: 230, minHeight: 180 },
  'account-data': { label: 'Account', minWidth: 230, minHeight: 180 },
}

export const WINDOW_IDS = Object.keys(WINDOWS)

const open = (x, y, w, h) => ({ rect: { x, y, w, h }, minimized: false })
const shut = (x, y, w, h) => ({ rect: { x, y, w, h }, minimized: true })

export const LAYOUT_PRESETS = [
  {
    id: 'deck',
    label: 'Control Deck',
    description: 'Everything in view.',
    windows: {
      primary: open(0, 0, 0.6, 1),
      'aux-monitor': open(0.6, 0, 0.4, 0.46),
      'account-data': open(0.6, 0.46, 0.2, 0.54),
      'tx-monitor': open(0.8, 0.46, 0.2, 0.54),
    },
  },
  {
    id: 'gaming',
    label: 'Gaming',
    description: 'Large playfield, account beside it.',
    windows: {
      primary: open(0, 0, 0.78, 1),
      'account-data': open(0.78, 0, 0.22, 0.62),
      'aux-monitor': shut(0.6, 0, 0.4, 0.46),
      'tx-monitor': shut(0.78, 0.62, 0.22, 0.38),
    },
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    description: 'Main in the middle, chain monitor full height.',
    windows: {
      'account-data': open(0, 0, 0.18, 0.5),
      'tx-monitor': open(0, 0.5, 0.18, 0.5),
      primary: open(0.18, 0, 0.44, 1),
      'aux-monitor': open(0.62, 0, 0.38, 1),
    },
  },
  {
    id: 'minter',
    label: 'Minter',
    description: 'Wide main window, panels stacked on the left.',
    windows: {
      'account-data': open(0, 0, 0.25, 0.36),
      'tx-monitor': open(0, 0.36, 0.25, 0.3),
      'aux-monitor': open(0, 0.66, 0.25, 0.34),
      primary: open(0.25, 0, 0.75, 1),
    },
  },
  {
    id: 'trader',
    label: 'Trader',
    description: 'Three columns.',
    windows: {
      'aux-monitor': open(0, 0, 0.29, 1),
      primary: open(0.29, 0, 0.45, 1),
      'account-data': open(0.74, 0, 0.26, 0.52),
      'tx-monitor': open(0.74, 0.52, 0.26, 0.48),
    },
  },
  {
    id: 'focus',
    label: 'Main only',
    description: 'Main window full screen, the rest on the status line.',
    windows: {
      primary: open(0, 0, 1, 1),
      'aux-monitor': shut(0.6, 0, 0.4, 0.46),
      'account-data': shut(0.6, 0.46, 0.2, 0.54),
      'tx-monitor': shut(0.8, 0.46, 0.2, 0.54),
    },
  },
]

export const findPreset = (id) => LAYOUT_PRESETS.find((preset) => preset.id === id) ?? null

/** Four windows need room: a small laptop starts with two, a tablet with one. */
export const defaultPresetId = (viewportWidth) => {
  if (viewportWidth < 1080) return 'focus'
  return viewportWidth < 1250 ? 'gaming' : 'deck'
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
const snap = (value) => Math.round(value / SNAP) * SNAP

/** Fractions -> pixels inside `area`, never below the minimum size or off the desktop. */
export function rectToPixels(rect, area, limits) {
  const width = clamp(rect.w * area.width - GUTTER, Math.min(limits.minWidth, area.width), area.width)
  const height = clamp(rect.h * area.height - GUTTER, Math.min(limits.minHeight, area.height), area.height)
  return {
    left: clamp(rect.x * area.width + GUTTER / 2, 0, area.width - width),
    top: clamp(rect.y * area.height + GUTTER / 2, 0, area.height - height),
    width,
    height,
  }
}

export function pixelsToRect(box, area) {
  return {
    x: (box.left - GUTTER / 2) / area.width,
    y: (box.top - GUTTER / 2) / area.height,
    w: (box.width + GUTTER) / area.width,
    h: (box.height + GUTTER) / area.height,
  }
}

export function moveBox(box, dx, dy, area) {
  return {
    ...box,
    left: clamp(snap(box.left + dx), 0, area.width - box.width),
    top: clamp(snap(box.top + dy), 0, area.height - box.height),
  }
}

export function resizeBox(box, dx, dy, area, limits) {
  return {
    ...box,
    width: clamp(snap(box.width + dx), limits.minWidth, area.width - box.left),
    height: clamp(snap(box.height + dy), limits.minHeight, area.height - box.top),
  }
}

const isRect = (rect) =>
  rect && ['x', 'y', 'w', 'h'].every((key) => Number.isFinite(rect[key])) && rect.w > 0 && rect.h > 0

/** Accept only a layout that has every window; anything else falls back to a preset. */
export function sanitizeWindows(windows) {
  if (!windows || typeof windows !== 'object') return null
  const clean = {}
  for (const id of WINDOW_IDS) {
    const entry = windows[id]
    if (!isRect(entry?.rect)) return null
    const { x, y, w, h } = entry.rect
    clean[id] = { rect: { x, y, w, h }, minimized: Boolean(entry.minimized) }
  }
  return clean
}
