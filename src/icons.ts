import { shallowReactive } from 'vue'

// Icons the backend may name (a menu item's `icon`), as data: Lucide's shape (`import { Package } from '@lucide/icons'`)
// or an app's own. An app registers only those it uses, so its bundle holds only them.

type IconNode = [tag: string, attributes: Record<string, unknown>, children?: IconNode[]]

export interface IconData {
  /** What the backend calls it: Lucide's names, such as `package`. An icon without one can't be named. */
  name?: string
  /** Other names it answers to, such as Lucide's older ones. */
  aliases?: string[]
  /** The square the drawing fits, or its `width` and `height`; 24 by default. */
  size?: number
  width?: number
  height?: number
  node: IconNode[]
}

// Reactive: an icon that arrives from the loader redraws whatever named it.
const registry = shallowReactive(new Map<string, IconData>())
let loader: ((name: string) => Promise<IconData | undefined>) | undefined
const asked = new Set<string>()

/** Where a name nobody registered is looked up, once (the prebuilt panel loads Lucide's icons this way). */
export function loadIconsWith(load: (name: string) => Promise<IconData | undefined>) {
  loader = load
}

/** Makes `icons` available by their `name` and `aliases`, a later one replacing an earlier one of that name. */
export function registerIcons(icons: IconData[]) {
  for (const icon of icons) {
    for (const name of [icon.name, ...(icon.aliases ?? [])]) if (name) registry.set(name, icon)
  }
}

export function findIcon(name: string) {
  const icon = registry.get(name)
  if (!icon && loader && !asked.has(name)) {
    asked.add(name)
    loader(name).then(found => found && registry.set(name, found), () => {})
  }
  return icon
}

const escape = (value: unknown) => String(value).replace(/[&"<>]/g, (char) => `&#${char.charCodeAt(0)};`)

/** The drawing as SVG markup. Tags are checked, values escaped: an icon is data, never markup of its own. */
export function iconMarkup(nodes: IconNode[]): string {
  return nodes.map(([tag, attributes, children]) => {
    if (!/^[a-z]+$/i.test(tag)) return ''
    const attrs = Object.entries(attributes).filter(([name]) => name !== 'key' && /^[a-z-]+$/i.test(name))
      .map(([name, value]) => ` ${name}="${escape(value)}"`).join('')
    return `<${tag}${attrs}>${iconMarkup(children ?? [])}</${tag}>`
  }).join('')
}
