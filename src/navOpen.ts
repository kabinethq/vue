import { reactive } from 'vue'

// Menu groups start closed. A group opens by hand or when the page shown is in it, and stays open, remembered in
// the browser, until it is closed by hand.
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

/** The keys of the open groups. */
export const openGroups = reactive(new Set(stored()))

export function setGroupOpen(key: string, open: boolean) {
  if (openGroups.has(key) === open) return
  if (open) openGroups.add(key)
  else openGroups.delete(key)
  try {
    localStorage.setItem(KEY, JSON.stringify([...openGroups]))
  } catch {}
}
