// Light or dark: the backend's default (bootstrap `theme`), or the user's own choice when the backend shows the
// switcher. The choice stays in this browser; `data-theme` on <html> fixes the look, its absence follows the device.
import { shallowRef } from 'vue'
import type { Theme } from './api'

export type Look = Theme['default']
const looks: Look[] = ['system', 'light', 'dark']
const KEY = 'kabinet-theme'

export const look = shallowRef<Look>(chosen() ?? 'system')
export const switcher = shallowRef(false)
show(look.value) // before sign-in too: the login screen in the look the user chose

/** The backend's theme, once the user is signed in. */
export function useTheme(theme: Theme | undefined) {
  switcher.value = theme?.switcher === true
  look.value = (switcher.value && chosen()) || theme?.default || 'system'
  show(look.value)
}

/** The switcher: the device's look, then light, then dark. */
export function switchLook() {
  look.value = looks[(looks.indexOf(look.value) + 1) % looks.length]!
  try { localStorage.setItem(KEY, look.value) } catch { /* private mode: it lasts this page only */ }
  show(look.value)
}

function chosen(): Look | null {
  try {
    const value = localStorage.getItem(KEY) as Look | null
    return value && looks.includes(value) ? value : null
  } catch {
    return null
  }
}

function show(value: Look) {
  if (value === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = value
}
