import type { App, Component, InjectionKey } from 'vue'
import type { Messages } from '../i18n'
import { inject } from 'vue'
import type { RealtimeTransport } from '@kabinet/api'
import type { IconData } from '../icons'
import type { FieldSchema } from './protocol'
import type { PanelTheme } from '../themes'

export type Registry = Record<string, Component>

export interface PanelOptions {
  /** Where the backend's API is mounted; `/kabinet` by default. */
  base?: string
  /** Clients of the realtime transports this app supports; without the one the backend names, it polls. */
  realtime?: RealtimeTransport[]
  /** Components the backend may name in a schema, such as `RichTextEditor`. */
  components?: Registry
  /** Replacements for built-in components, such as `TextInput: MyTextInput`. */
  overrides?: Registry
  /** Text under the sign-in form, such as where to get an account or, on a public demo, its sign-in. */
  loginNote?: string
  /** Icons the backend may name, such as a menu item's: `[Package, Truck]` from '@lucide/icons'. */
  icons?: IconData[]
  /** Looks up an icon the backend names that `icons` lacks, such as `name => import(...)`: loaded when first drawn. */
  iconLoader?: (name: string) => Promise<IconData | undefined>
  /** Packages that add to the panel itself, such as page tabs. */
  plugins?: KabinetPlugin[]
  /** Visual themes the user may pick in their menu, besides the default; runtime plugins add theirs. */
  themes?: PanelTheme[]
  /** The path the panel's pages sit under on their host, such as `/admin`; the host's root by default. */
  basePath?: string
  /** The panel's language until the backend names its own (bootstrap `locale`); the browser's by default. */
  locale?: string
}

/** Places in the layout open to plugins.
 * - `header.start`: right after the panel's name, taking the free width (page tabs).
 * - `table.cell`: in each cell of a resource's table, after its value (the cell edit's pencil sits there too); the
 *   component gets `schema` (the resource's), `column` and `record`. */
export type Zone = 'header.start' | 'table.cell'

/** What a plugin adds: anything a Vue plugin can (`install`), and components in the panel's layout. */
export interface KabinetPlugin {
  install?(app: App): void
  /** `main`: the main area instead of its one screen (page tabs: a screen per tab, each a `Screen`). */
  layout?: { main?: Component }
  /** Components the plugin adds to the panel's places, after other plugins' there. */
  zones?: { [name in Zone]?: Component }
  /** Components the backend may name in a schema, as the app's `components` (a field editor: `kabinet/TinyMce`). */
  components?: Registry
  /** The text of an active filter's chip, by its custom component (`dtkt/Query`): a saved query's name for its key.
   * Until a promise settles, and without one, the chip shows the value's start. The last plugin with one wins. */
  filterChips?: { [component: string]: (value: string, context: { resource: string; filter: FieldSchema }) => string | Promise<string> }
  /** The dialog `pickFile` shows (a file library): gets `kind`, emits `pick` with `{ url, name }` or `close`. The
   * last plugin with one wins. */
  filePicker?: Component
  /** Clients of realtime transports, as the app's `realtime`: the prebuilt panel has none of its own. */
  realtime?: RealtimeTransport[]
  /** Icons the plugin draws or the backend may name for it, as the app's `icons`. */
  icons?: IconData[]
  /** Themes it offers, as the app's `themes` (a runtime plugin with only styles is one). */
  themes?: PanelTheme[]
  /** The panel's text in other languages, by language (`{ uk: { Save: 'Зберегти' } }`): a language pack is a
   * plugin with only this. A later plugin's entry wins, so an app's own plugin can reword the panel. */
  messages?: { [locale: string]: Messages }
}

export const RegistryKey: InjectionKey<Registry> = Symbol('registry')
export const LoginNoteKey: InjectionKey<string> = Symbol('login-note')
export const PluginsKey: InjectionKey<KabinetPlugin[]> = Symbol('plugins')
/** The key of the schema field a component renders, for one that needs it (a file field's upload URL). */
export const FieldKeyKey: InjectionKey<string> = Symbol('field-key')
/** The form's errors by key, for a component whose parts have their own (a Repeater's rows: `key.index.field`). */
export const FormErrorsKey: InjectionKey<Record<string, string>> = Symbol('form-errors')

/** Built-ins first, then plugins' components, the app's, then overrides: the last one wins. */
export function createRegistry(builtins: Registry, options: PanelOptions = {}): Registry {
  const plugins = (options.plugins ?? []).map(plugin => plugin.components)
  return Object.assign({}, builtins, ...plugins, options.components, options.overrides)
}

/** Resolves a schema's component name: only registered components, never arbitrary code. `undefined` for a name
 * this bundle doesn't have (a server's custom component, or one from a newer protocol); the caller falls back. */
export function useComponent(name: string): Component | undefined {
  const component = inject(RegistryKey)?.[name]
  if (!component && import.meta.env.DEV && !warned.has(name)) {
    warned.add(name)
    console.warn(`Unknown component "${name}": shown read-only.`)
  }
  return component
}
const warned = new Set<string>()
