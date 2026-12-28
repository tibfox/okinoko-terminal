import test from 'node:test'
import assert from 'node:assert/strict'
import {
  GUTTER, LAYOUT_PRESETS, WINDOWS, WINDOW_IDS, defaultPresetId, findPreset,
  moveBox, pixelsToRect, rectToPixels, resizeBox, sanitizeWindows,
} from '../src/components/terminal/layout.js'

const area = { width: 1400, height: 800 }
const loose = { minWidth: 1, minHeight: 1 }

test('every preset places every window inside the desktop', () => {
  for (const preset of LAYOUT_PRESETS) {
    assert.deepEqual(Object.keys(preset.windows).sort(), [...WINDOW_IDS].sort(), preset.id)
    for (const [id, { rect }] of Object.entries(preset.windows)) {
      const box = rectToPixels(rect, area, WINDOWS[id])
      assert.ok(box.left >= 0 && box.top >= 0, `${preset.id}/${id} starts on the desktop`)
      assert.ok(box.left + box.width <= area.width + 0.01, `${preset.id}/${id} fits in width`)
      assert.ok(box.top + box.height <= area.height + 0.01, `${preset.id}/${id} fits in height`)
    }
  }
})

test('open windows of a preset never overlap', () => {
  for (const preset of LAYOUT_PRESETS) {
    const boxes = Object.values(preset.windows).filter((w) => !w.minimized)
      .map((w) => rectToPixels(w.rect, area, loose))
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const apart = a.left + a.width <= b.left + 0.01 || b.left + b.width <= a.left + 0.01 ||
        a.top + a.height <= b.top + 0.01 || b.top + b.height <= a.top + 0.01
      assert.ok(apart, preset.id)
    }))
  }
})

test('neighbours are one gutter apart', () => {
  const { primary, 'aux-monitor': monitor } = findPreset('deck').windows
  const a = rectToPixels(primary.rect, area, loose)
  const b = rectToPixels(monitor.rect, area, loose)
  assert.equal(Math.round(b.left - (a.left + a.width)), GUTTER)
})

test('pixels and fractions round-trip', () => {
  const box = { left: 100, top: 60, width: 500, height: 400 }
  const back = rectToPixels(pixelsToRect(box, area), area, loose)
  for (const key of Object.keys(box)) assert.ok(Math.abs(back[key] - box[key]) < 1e-6, key)
})

test('a window cannot be dragged off the desktop', () => {
  const box = { left: 100, top: 60, width: 500, height: 400 }
  assert.deepEqual(moveBox(box, -9999, -9999, area), { ...box, left: 0, top: 0 })
  assert.deepEqual(moveBox(box, 9999, 9999, area), { ...box, left: 900, top: 400 })
})

test('resizing respects the minimum size and the desktop edge', () => {
  const box = { left: 1000, top: 60, width: 300, height: 400 }
  const limits = { minWidth: 230, minHeight: 180 }
  assert.equal(resizeBox(box, -9999, -9999, area, limits).width, 230)
  assert.equal(resizeBox(box, 9999, 9999, area, limits).width, 400)
})

test('a desktop smaller than the minimum still gets a visible window', () => {
  const box = rectToPixels({ x: 0.5, y: 0, w: 0.5, h: 1 }, { width: 400, height: 300 }, WINDOWS.primary)
  assert.deepEqual(box, { left: 0, top: 0, width: 400, height: 300 })
})

test('broken saved layouts are rejected', () => {
  assert.equal(sanitizeWindows(null), null)
  assert.equal(sanitizeWindows({ primary: { rect: { x: 0, y: 0, w: 1, h: 1 } } }), null)
  const good = structuredClone(findPreset('deck').windows)
  assert.ok(sanitizeWindows(good))
  good.primary.rect.w = NaN
  assert.equal(sanitizeWindows(good), null)
})

test('small screens start with fewer windows', () => {
  assert.equal(defaultPresetId(920), 'focus')
  assert.equal(defaultPresetId(1100), 'gaming')
  assert.equal(defaultPresetId(1600), 'deck')
})
