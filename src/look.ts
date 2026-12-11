// The look a backend may leave out (protocol 1.15): what it sends, else the shown theme's default (its manifest's
// `defaults`), else the panel's own.
import { computed, shallowRef } from 'vue'
import type { Bootstrap, TableSchema } from '@kabinet/api'
import { theme } from './themes'

type TableUi = TableSchema['ui']
type Headings = NonNullable<Bootstrap['headings']>

/** A theme's say on the look, where the backend says nothing. */
export interface LookDefaults {
  headings?: Headings
  tables?: Pick<TableUi, 'density' | 'sticky' | 'filters'>
}

/** The bootstrap's `headings`, when it sends one. */
export const sentHeadings = shallowRef<Headings>()
export const headings = computed<Headings>(() => sentHeadings.value ?? theme.value?.defaults?.headings ?? 'plain')

/** A table's `ui` with every look filled in. */
export function tableLook(ui: TableUi) {
  const own = theme.value?.defaults?.tables
  return {
    ...ui,
    density: ui.density ?? own?.density ?? 'normal',
    sticky: { header: false, column: false, ...own?.sticky, ...ui.sticky },
    filters: { menu: false, label: true, count: true, chips: true, ...own?.filters, ...ui.filters },
  }
}
