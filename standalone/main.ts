// The prebuilt panel (`dist/`): for a backend that serves the panel itself, with no frontend build of its own. The
// page names what differs per app in `<script type="application/json" id="kabinet">`; everything else is here.
import '../src/panel.css'
import { createKabinet, loadPlugins, MorphToSelect, RelationshipSelect, Select } from '../src/index'
import { centrifugo } from '@kabinet/realtime-centrifugo'
import { pusher } from '@kabinet/realtime-pusher'
import { lucideDynamicIconImports } from '@lucide/icons/dynamic'
import type { IconData } from '../src/icons'

interface PageConfig {
  /** The API prefix: `/kabinet` by default. */
  base?: string
  /** Where the panel's pages are on the host: `/admin`, or the root. */
  path?: string
  locale?: string
  loginNote?: string
  /** More runtime plugins: folders with a `plugin.json`, relative to the page. */
  plugins?: string[]
}

// The language packs and themes that come with the panel, next to this file.
const BUILT_IN = ['uk', 'ledger']
// Through a variable: Vite rewrites `new URL(…, import.meta.url)` as an asset of the build, and these folders aren't.
const here = import.meta.url

const element = document.getElementById('kabinet')
const config: PageConfig = element ? JSON.parse(element.textContent || '{}') : {}
const icons = lucideDynamicIconImports as Record<string, () => Promise<{ default: IconData }>>

createKabinet({
  base: config.base,
  basePath: config.path,
  locale: config.locale,
  loginNote: config.loginNote,
  components: { Select, RelationshipSelect, MorphToSelect },
  realtime: [pusher(), centrifugo()],
  // Any Lucide icon the backend names, each its own small file, fetched when first drawn.
  iconLoader: async name => (await icons[name]?.())?.default,
  plugins: await loadPlugins([...BUILT_IN.map(name => new URL(`plugins/${name}/`, here).href), ...config.plugins ?? []]),
}).mount('#app')
