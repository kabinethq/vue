import { inject, reactive, shallowRef, type InjectionKey } from 'vue'
import { on, type Me, type Record } from '@kabinet/api'

// The client and the protocol's types live in @kabinet/api; below is the panel's reactive view of the client.
export * from '@kabinet/api'

/** Who is signed in: `undefined` until `api.me()` answers, `null` for nobody (the login screen). */
export const user = shallowRef<Me | null | undefined>(undefined)
on('user', (me) => (user.value = me))

/** The server speaks another major version of the protocol: the app gives way to a reload screen (index.ts). */
export const outdated = shallowRef(false)
on('outdated', () => (outdated.value = true))

/** Bumped per resource whenever its records change, so every table and form of it reloads, wherever it is on the page. */
export const revisions = reactive<{ [resource: string]: number }>({})
on('changed', (resource) => (revisions[resource] = (revisions[resource] ?? 0) + 1))

/** The record a form edits (`null`: a new one), for its file fields' upload and download URLs. */
export const FormRecordKey: InjectionKey<{ resource: string; record: Record | null }> = Symbol('form-record')

/** Whose action a dialog's form runs (a resource's or a custom page's): its FileInput uploads for it. */
export const ActionScopeKey: InjectionKey<{ resource: string; action: string } | { page: string; action: string }> = Symbol('action-scope')

/** The record a plugin's component sits on: a form's (`null` record: a new one) or a view's. */
export const useRecord = () => inject(FormRecordKey, null)

/** The table a plugin's component sits in (a filter's, a cell's, the toolbar's). */
export interface TableContext {
  resource: string
  /** The parameters its controls set (`filter[...]`, `search`, `sort`); read only, `set` changes them. */
  readonly values: { [param: string]: string }
  /** The whole query string it lists by, without paging: `values` plus what the table fixes (the block's filters, a
   * master's row, a relation's `via`). Empty while a detail waits for its master's row. */
  query(): string
  /** Changes one parameter (blank unsets it), as the table's own controls do: back to page 1. */
  set(param: string, value: string): void
  /** Asks for the shown rows again. */
  reload(): void
}
export const TableKey: InjectionKey<TableContext> = Symbol('table')
export const useTable = () => inject(TableKey, null)
