/*
 * In-app replacement for window.alert / confirm, callable from anywhere.
 * <DialogHost> renders whatever is waiting here.
 */

let current = null
const waiting = []
const listeners = new Set()

const publish = () => listeners.forEach((listener) => listener(current))

const next = () => {
  current = waiting.shift() ?? null
  publish()
}

const open = (dialog) =>
  new Promise((resolve) => {
    waiting.push({ ...dialog, resolve })
    if (!current) next()
  })

export const confirmDialog = (message, { title = 'Confirm', confirmLabel = 'Yes', cancelLabel = 'Cancel' } = {}) =>
  open({ message, title, confirmLabel, cancelLabel })

export const notify = (message, { title = 'Notice' } = {}) => open({ message, title, confirmLabel: 'OK' })

export function closeDialog(answer) {
  const dialog = current
  next()
  dialog?.resolve(answer)
}

export function subscribeDialog(listener) {
  listeners.add(listener)
  listener(current)
  return () => listeners.delete(listener)
}
