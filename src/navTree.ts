import type { MenuEntry, MenuResourceLink } from './api'
import { formPath, resourcePath } from './router'

/**
 * A menu link, or a group of them; `page`: a page, or a group whose first link is one (a line parts them from resources).
 * `key`: a group's labels from the top, which names it in the remembered open groups.
 */
export type NavNode =
  | { kind: 'link'; label: string; icon?: string; path: string; page: boolean; external?: boolean }
  | { kind: 'group'; key: string; label: string; icon?: string; children: NavNode[]; page: boolean }

/** The backend's menu, already in order and filtered for the user, with each link's path in the panel. */
export function navTree(entries: MenuEntry[], pagePath: (name: string) => string, parent = ''): NavNode[] {
  // The protocol allows only paths and web URLs: anything else (`javascript:`) is dropped, whatever the backend sent.
  const safe = entries.filter((entry) => !('url' in entry) || /^(\/(?!\/)|https?:\/\/)/i.test(entry.url))
  return safe.map((entry): NavNode => {
    if ('items' in entry) {
      const key = parent ? `${parent}/${entry.label}` : entry.label
      const children = navTree(entry.items, pagePath, key)
      return { kind: 'group', key, label: entry.label, icon: entry.icon, children, page: children[0]?.page ?? false }
    }
    // An address outside the panel: a plain link, another site's in a new tab.
    if ('url' in entry) return { kind: 'link', label: entry.label, icon: entry.icon, path: entry.url, page: false, external: true }
    const page = 'page' in entry
    return { kind: 'link', label: entry.label, icon: entry.icon, path: page ? pagePath(entry.page) : linkPath(entry), page }
  })
}

/** The first link, depth first: where the panel opens. */
export function firstPath(nodes: NavNode[]): string | undefined {
  for (const node of nodes) {
    const path = node.kind === 'link' ? (node.external ? undefined : node.path) : firstPath(node.children)
    if (path) return path
  }
}

/** Where a resource link opens: its list, filtered or not, a record, or the create form. */
function linkPath(link: MenuResourceLink): string {
  if (link.record !== undefined) return formPath({ resource: link.resource, id: link.record, view: true })
  if (link.create) return formPath({ resource: link.resource, id: null })
  const query = new URLSearchParams()
  const add = (param: string, value: unknown) => {
    if (value !== null && typeof value === 'object') for (const [key, nested] of Object.entries(value)) add(`${param}[${key}]`, nested)
    else query.set(param, String(value))
  }
  for (const [key, value] of Object.entries(link.filters ?? {})) add(`filter[${key}]`, value)
  const search = query.toString()
  return resourcePath(link.resource) + (search ? `?${search}` : '')
}

/** Whether a link goes to exactly `path`. */
export function hasPath(nodes: NavNode[], path: string): boolean {
  return nodes.some((node) => node.kind === 'link' ? !node.external && node.path === path : hasPath(node.children, path))
}

/** The keys of the groups a link to `path` sits in, outermost first. */
export function groupsWith(nodes: NavNode[], path: string): string[] {
  for (const node of nodes) {
    if (node.kind === 'group' && hasPath(node.children, path)) return [node.key, ...groupsWith(node.children, path)]
  }
  return []
}
