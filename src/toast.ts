import { markRaw, shallowReactive, type Component } from 'vue'

export interface Toast {
  id: string
  text?: string
  component?: Component
  props?: { [prop: string]: unknown }
}

/** Shown toasts, oldest first. */
export const toasts = shallowReactive<Toast[]>([])
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let count = 0

/** Shows a toast: a text, or a component that gets `props` and may emit `close`. It goes after `timeout` ms (0:
 * only when closed); one with a shown toast's `id` takes its place. Returns what closes it. */
export function toast(
  content: string | { component: Component; props?: { [prop: string]: unknown } },
  { timeout = 4000, id = `toast-${++count}` }: { timeout?: number; id?: string } = {},
) {
  const shown: Toast = typeof content === 'string' ? { id, text: content } : { id, component: markRaw(content.component), props: content.props }
  const at = toasts.findIndex((toast) => toast.id === id)
  if (at === -1) toasts.push(shown)
  else toasts.splice(at, 1, shown)
  clearTimeout(timers.get(id))
  if (timeout) timers.set(id, setTimeout(() => dismiss(id), timeout))
  return () => dismiss(id)
}

export function dismiss(id: string) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  const at = toasts.findIndex((toast) => toast.id === id)
  if (at !== -1) toasts.splice(at, 1)
}
