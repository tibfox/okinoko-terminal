import { createContext } from 'preact'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { defaultPresetId, findPreset, sanitizeWindows, WINDOW_IDS } from '../layout.js'

const LAYOUT_KEY = 'okinoko_layout'
const SAVED_KEY = 'okinoko_saved_layouts'
const MAX_SAVED = 8
const FULL = { x: 0, y: 0, w: 1, h: 1 }

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the layout still works for this visit.
  }
}

const readSaved = () => {
  const list = read(SAVED_KEY)
  if (!Array.isArray(list)) return []
  return list
    .map((entry) => ({ id: entry?.id, label: entry?.label, windows: sanitizeWindows(entry?.windows) }))
    .filter((entry) => typeof entry.id === 'string' && typeof entry.label === 'string' && entry.windows)
}

const initialWindows = () =>
  sanitizeWindows(read(LAYOUT_KEY)) ?? findPreset(defaultPresetId(window.innerWidth)).windows

const WindowContext = createContext(null)

export function WindowProvider({ children }) {
  const [windows, setWindows] = useState(initialWindows)
  // Back to front: the last id is on top.
  const [stack, setStack] = useState(WINDOW_IDS)
  const [savedLayouts, setSavedLayouts] = useState(readSaved)
  const beforeFocusRef = useRef(null)
  const [focusMode, setFocusMode] = useState(false)

  useEffect(() => {
    // Dragging updates on every pointer move; one write at the end is enough.
    const id = setTimeout(() => write(LAYOUT_KEY, windows), 300)
    return () => clearTimeout(id)
  }, [windows])

  useEffect(() => write(SAVED_KEY, savedLayouts), [savedLayouts])

  const patch = useCallback((id, change) => {
    setFocusMode(false)
    setWindows((prev) => ({ ...prev, [id]: { ...prev[id], ...change } }))
  }, [])

  const raise = useCallback((id) => {
    setStack((prev) => (prev.at(-1) === id ? prev : [...prev.filter((other) => other !== id), id]))
  }, [])

  const setRect = useCallback((id, rect) => patch(id, { rect, restore: undefined }), [patch])

  const minimize = useCallback((id) => patch(id, { minimized: true }), [patch])

  const show = useCallback((id) => {
    patch(id, { minimized: false })
    raise(id)
  }, [patch, raise])

  const toggleMaximize = useCallback((id) => {
    setFocusMode(false)
    setWindows((prev) => {
      const current = prev[id]
      const next = current.restore
        ? { rect: current.restore, minimized: false }
        : { rect: FULL, minimized: false, restore: current.rect }
      return { ...prev, [id]: next }
    })
    raise(id)
  }, [raise])

  const applyLayout = useCallback((id) => {
    const layout = findPreset(id) ?? savedLayouts.find((entry) => entry.id === id)
    if (!layout) return
    setFocusMode(false)
    setWindows(layout.windows)
  }, [savedLayouts])

  const saveLayout = useCallback((label) => {
    const name = label.trim().slice(0, 40)
    if (!name) return
    const entry = { id: `custom-${Date.now().toString(36)}`, label: name, windows: sanitizeWindows(windows) }
    setSavedLayouts((prev) => [...prev, entry].slice(-MAX_SAVED))
  }, [windows])

  const deleteLayout = useCallback((id) => {
    setSavedLayouts((prev) => prev.filter((entry) => entry.id !== id))
  }, [])

  const toggleFocusMode = useCallback(() => {
    if (focusMode && beforeFocusRef.current) {
      setWindows(beforeFocusRef.current)
      setFocusMode(false)
      return
    }
    beforeFocusRef.current = windows
    setWindows(findPreset('focus').windows)
    setFocusMode(true)
  }, [focusMode, windows])

  const value = useMemo(
    () => ({
      windows, stack, savedLayouts, focusMode,
      raise, setRect, minimize, show, toggleMaximize,
      applyLayout, saveLayout, deleteLayout, toggleFocusMode,
    }),
    [windows, stack, savedLayouts, focusMode, raise, setRect, minimize, show, toggleMaximize,
      applyLayout, saveLayout, deleteLayout, toggleFocusMode],
  )

  return <WindowContext.Provider value={value}>{children}</WindowContext.Provider>
}

export const useWindows = () => useContext(WindowContext)
