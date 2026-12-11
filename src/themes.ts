// Visual themes: stylesheets over the panel's own, offered by the app (`createKabinet({ themes })`) or installed as
// runtime plugins with only styles. Only the shown theme's files are on the page; the default theme is none.
// The backend names the starting theme and whether users may pick another (bootstrap `theme.name` / `theme.picker`),
// as it does the look (`theme.ts`). The browser keeps the user's choice and, apart, the files last shown: the next
// load puts those back as soon as the panel's code runs, before plugins load and before mounting, so nothing flashes.
import { shallowRef } from 'vue'
import type { LookDefaults } from './look'

export interface PanelTheme {
  /** The backend names it (`theme.name`); also `data-kabinet-theme` on <html> while it is shown. */
  name: string
  /** In the user's menu. */
  label: string
  /** Its stylesheets, each with its SRI hash when it has one. */
  styles: { href: string; integrity?: string }[]
  /** The look it prefers where the backend says nothing (`headings`, `tables`). */
  defaults?: LookDefaults
}

/** The bootstrap's say on themes (its `theme`, next to the look's `default` and `switcher`). */
interface ThemeSettings {
  name?: string
  picker?: boolean
}

const CHOICE = 'kabinet-panel-theme'
const SHOWN = 'kabinet-panel-theme-shown'

/** The themes the app offers besides the default. */
export const themes = shallowRef<PanelTheme[]>([])
/** The theme on the page; `null` is the panel's default look. */
export const theme = shallowRef<PanelTheme | null>(shown())
/** Whether the backend lets the user pick: the user's menu then lists the themes. */
export const picker = shallowRef(false)
let links: HTMLLinkElement[] = []
show(theme.value)

/** The app's list. Before sign-in the user's own choice shows, as the look does; a theme no longer offered goes. */
export function offerThemes(list: PanelTheme[]) {
  themes.value = list
  apply(find(choice() ?? theme.value?.name))
}

/** The backend's settings, once the user is signed in. */
export function useThemeSettings(settings: ThemeSettings | undefined) {
  picker.value = settings?.picker === true
  const named = find(settings?.name)
  if (settings?.name && !named) console.warn(`kabinet: theme "${settings.name}" is not installed, the default shows`)
  const chosen = picker.value ? choice() : null
  apply(chosen === null ? named : find(chosen))
}

/** The user's pick in their menu; `null` is the default look, a choice too. */
export function chooseTheme(next: PanelTheme | null) {
  save(CHOICE, next?.name ?? '')
  apply(next)
}

/** A stylesheet link, checked against its SRI hash when it has one. */
export function stylesheet(href: string, integrity?: string): HTMLLinkElement {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href })
  if (integrity) Object.assign(link, { integrity, crossOrigin: 'anonymous' })
  return link
}

const find = (name: string | undefined) => themes.value.find(offered => offered.name === name) ?? null

function apply(next: PanelTheme | null) {
  theme.value = next
  save(SHOWN, next && JSON.stringify(next))
  show(next)
}

/** The user's choice: a theme's name, '' for the default, `null` when they never chose. */
function choice(): string | null {
  try { return localStorage.getItem(CHOICE) } catch { return null }
}

function shown(): PanelTheme | null {
  try {
    const value = JSON.parse(localStorage.getItem(SHOWN) ?? 'null') as PanelTheme | null
    const valid = typeof value?.name === 'string' && Array.isArray(value.styles)
      && value.styles.every(style => typeof style?.href === 'string')
    return valid ? value : null
  } catch {
    return null
  }
}

function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* private mode: it lasts this page only */ }
}

/** Puts the theme's links in <head>; the same files stay, so applying it again doesn't flash. */
function show(next: PanelTheme | null) {
  const wanted = next?.styles ?? []
  const same = links.length === wanted.length && wanted.every((style, index) =>
    links[index]!.href === new URL(style.href, location.href).href && links[index]!.integrity === (style.integrity ?? ''))
  if (!same) {
    links.forEach(link => link.remove())
    links = wanted.map(style => stylesheet(style.href, style.integrity))
    document.head.append(...links)
  }
  if (next) document.documentElement.dataset.kabinetTheme = next.name
  else delete document.documentElement.dataset.kabinetTheme
}
