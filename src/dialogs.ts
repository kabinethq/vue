import { markRaw, shallowReactive, type Component } from 'vue'

export interface DialogOptions {
  title: string
  description?: string
  variant?: 'modal' | 'drawer' | 'palette'
  /** The component's props. */
  props?: { [prop: string]: unknown }
  /** Attributes of the dialog box (`class`, `data-part`), for styling it. */
  attrs?: { [attr: string]: unknown }
  /** Called once it closes, however it did. */
  onClose?: () => void
}

/** Dialogs the panel shows for whoever opened them, oldest first. */
export const dialogs = shallowReactive<(DialogOptions & { id: number; component: Component })[]>([])
let count = 0

/** Shows `component` in a dialog the panel holds, so it outlives its opener (a filter in a popover that closes).
 * The component may emit `close`; Escape and the overlay close it too. Returns what closes it. */
export function openDialog(component: Component, options: DialogOptions) {
  const id = ++count
  dialogs.push({ ...options, id, component: markRaw(component) })
  return () => closeDialog(id)
}

export function closeDialog(id: number) {
  const at = dialogs.findIndex((dialog) => dialog.id === id)
  if (at === -1) return
  const [closed] = dialogs.splice(at, 1)
  closed.onClose?.()
}
