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

const registry = new Map<string, IconData>()

/** Makes `icons` available by their `name` and `aliases`, a later one replacing an earlier one of that name. */
export function registerIcons(icons: IconData[]) {
  for (const icon of icons) {
    for (const name of [icon.name, ...(icon.aliases ?? [])]) if (name) registry.set(name, icon)
  }
}

export const findIcon = (name: string) => registry.get(name)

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
