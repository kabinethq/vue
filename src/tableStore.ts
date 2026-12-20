import type { Route } from './router'
import { user } from './api'

/**
 * A table's choices kept in this browser: its page's path without the record, so one resource's records share
 * them (`/resources/clients/:id/edit`), and the table's block id or resource; per user, as one browser may be
 * shared. Storage may be off (private mode): then nothing is kept and the server's defaults stand.
 */
export function tableStore(route: Route, table: string) {
  const id = route.form?.id
  const path = id == null ? route.path : route.path.replace(`/${encodeURIComponent(String(id))}`, '/:id')
  const key = `kabinet:table:${user.value?.id ?? ''}:${path}#${table}`
  const read = (): { [name: string]: unknown } => {
    try { return JSON.parse(localStorage.getItem(key) ?? '{}') } catch { return {} }
  }
  return {
    get: <T>(name: string) => read()[name] as T | undefined,
    set(name: string, value: unknown) {
      const all = read()
      if (value === undefined) delete all[name]
      else all[name] = value
      try {
        if (Object.keys(all).length) localStorage.setItem(key, JSON.stringify(all))
        else localStorage.removeItem(key)
      } catch { /* storage off: it lasts this page only */ }
    },
  }
}
