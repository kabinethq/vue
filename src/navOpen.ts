import { reactive, shallowRef } from 'vue'

// Menu groups start closed. One opened by hand stays open, remembered in the browser, until closed by hand. The
// groups holding the page shown open by themselves and close again when the page leaves them.
const KEY = 'panel.nav.open'

/** Storage can be blocked (private mode, a sandbox): then the open groups just aren't remembered. */
function stored(): string[] {
  try {
    const keys = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(keys) ? keys.filter((key) => typeof key === 'string') : []
  } catch {
    return []
  }
}

/** Opened by hand. */
const manual = reactive(new Set(stored()))
/** Holding the page shown. */
const current = shallowRef<string[]>([])
/** Of `current`, closed by hand: shut until the page changes. */
const dismissed = reactive(new Set<string>())

export function isGroupOpen(key: string) {
  return manual.has(key) || (current.value.includes(key) && !dismissed.has(key))
}

/** The groups holding the page now shown, outermost first. */
export function showPageIn(keys: string[]) {
  current.value = keys
  dismissed.clear()
}

/** The user opened or closed a group; a change the menu made itself is no news. */
export function toggleGroup(key: string, open: boolean) {
  if (open === isGroupOpen(key)) return
  if (open && current.value.includes(key)) dismissed.delete(key)
  else if (open) manual.add(key)
  else {
    manual.delete(key)
    if (current.value.includes(key)) dismissed.add(key)
  }
  try {
    localStorage.setItem(KEY, JSON.stringify([...manual]))
  } catch {}
}
