// Plugins built apart from the panel and installed next to it: the panel loads them when it starts, no rebuild.
// A plugin imports `vue`, `@kabinet/vue` and `@kabinet/api` by their bare names and must get the panel's own copies
// (one reactivity, one router, one inject()). An import map points each name at a tiny module that re-exports the
// panel's copy, so this works the same under Vite's dev server and in a build, where those copies are bundled.
import * as vue from 'vue'
import { shallowRef } from 'vue'
import * as api from '@kabinet/api'
import * as kabinet from './index'
import type { KabinetPlugin } from './renderer/panel'
import { stylesheet } from './themes'
import type { LookDefaults } from './look'

/** `plugin.json` next to a plugin's files, written by its build. Paths are relative to it. Without `module` it is a
 * theme: only styles, put on the page when the user picks it. */
interface PluginManifest {
  name: string
  /** A theme's name in the user's menu; `name` when absent. */
  label?: string
  /** The exact Vue it was compiled for: compiled Vapor templates call Vue's internal helpers. None without templates. */
  vue?: string
  module?: { file: string; integrity?: string }
  styles?: { file: string; integrity?: string }[]
  /** A theme's look where the backend says nothing: `{ headings: 'bar', tables: { density: 'compact' } }`. */
  defaults?: LookDefaults
  /** A language pack: the panel's text by language (`{ uk: { file: 'uk.json' } }`), with no code either. */
  messages?: { [locale: string]: { file: string; integrity?: string } }
}

const SHARED = Symbol.for('kabinet.shared')

/**
 * Loads the plugins a list names (`["tabs/"]`: each a folder with its `plugin.json`, relative to the list) and
 * gives them to `createKabinet({ plugins })`. The list is a URL of that JSON, or the folders themselves (relative
 * to the page). A plugin that fails to load is left out; the panel works without it.
 * Needs a browser with several import maps (Chrome 133+, Safari 18.4+).
 */
export async function loadPlugins(listUrl: string | string[]): Promise<KabinetPlugin[]> {
  const list = new URL(typeof listUrl === 'string' ? listUrl : '', location.href)
  const folders: string[] = typeof listUrl === 'string' ? await fetch(list).then(response => response.json()) : listUrl
  share()
  const loaded = await Promise.all(folders.map(folder => load(new URL(folder, list)).catch(error => {
    console.error(`kabinet: plugin ${folder} not loaded`, error)
    return null
  })))
  return loaded.filter(plugin => plugin !== null)
}

async function load(folder: URL): Promise<KabinetPlugin> {
  // A folder's query (`dtkt/?v=e8f0b1`) is its version: it goes on `plugin.json` and on each file that has none of
  // its own, so a new version gets past every cache.
  const at = (file: string) => {
    const href = new URL(file, folder)
    href.search ||= folder.search
    return href.href
  }
  const url = at('plugin.json')
  const manifest: PluginManifest = await fetch(url).then(response => response.json())
  const styles = (manifest.styles ?? []).map(style => ({ href: at(style.file), integrity: style.integrity }))
  if (!manifest.module && manifest.messages) return { messages: await messages(manifest.messages, at) }
  // No code, so no Vue to match: a theme's files load only once it is chosen (`themes.ts`).
  if (!manifest.module) return { themes: [{ name: manifest.name, label: manifest.label ?? manifest.name, styles, defaults: manifest.defaults }] }
  // A module with no templates (a realtime transport) names no Vue.
  if (manifest.vue !== undefined && !sameVue(manifest.vue, vue.version)) throw new Error(`built for Vue ${manifest.vue}, the panel has ${vue.version}`)
  document.head.append(...styles.map(style => stylesheet(style.href, style.integrity)))
  const module = at(manifest.module.file)
  if (manifest.module.integrity) addImportMap({ integrity: { [module]: manifest.module.integrity } })
  return (await import(/* @vite-ignore */ module)).default
}

/**
 * A plugin's compiled templates call Vue's internal helpers. A prerelease may change them without a new name, so it needs the
 * exact build; a stable patch only adds helpers, and a missing one fails the module's import loudly, so the minor is enough.
 */
export function sameVue(built: string, panel: string): boolean {
  if (built.includes('-') || panel.includes('-')) return built === panel
  return built.split('.', 2).join('.') === panel.split('.', 2).join('.')
}

/** A language pack's files, each checked against its `integrity` when it has one. */
async function messages(files: NonNullable<PluginManifest['messages']>, at: (file: string) => string) {
  const entries = await Promise.all(Object.entries(files).map(async ([locale, { file, integrity }]) =>
    [locale, await fetch(at(file), { integrity }).then(response => response.json())] as const))
  return Object.fromEntries(entries)
}

/** Maps the shared names to the panel's copies, once: an import map can't take a name back. */
function share() {
  const global = globalThis as Record<symbol, unknown>
  if (global[SHARED]) return
  const modules: Record<string, object> = { vue, '@kabinet/vue': kabinet, '@kabinet/api': api }
  global[SHARED] = modules
  addImportMap({ imports: Object.fromEntries(Object.entries(modules).map(([name, module]) => [name, reexport(name, module)])) })
}

/** A module that exports what the panel's copy of `name` does. */
function reexport(name: string, module: object) {
  const names = Object.keys(module).filter(key => key !== 'default' && /^[A-Za-z_$][\w$]*$/.test(key))
  const source = `const m = globalThis[Symbol.for('kabinet.shared')][${JSON.stringify(name)}];\n`
    + `export const { ${names.join(', ')} } = m;\n`
    + ('default' in module ? 'export default m.default;\n' : '')
  return URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
}

function addImportMap(map: object) {
  const script = document.createElement('script')
  script.type = 'importmap'
  script.textContent = JSON.stringify(map)
  document.head.append(script)
}

/** The server's options for each plugin, by package name (bootstrap `plugins`, protocol 1.13). */
export const pluginOptions = shallowRef<{ [name: string]: { [option: string]: unknown } }>({})

/** One plugin's options, as `pluginOption('@kabinethq/tabs', 'new')`: what the server set, or undefined. */
export function pluginOption(name: string, option: string): unknown {
  return pluginOptions.value[name]?.[option]
}
