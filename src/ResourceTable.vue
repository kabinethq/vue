<script setup vapor lang="ts">
// A `table` block: a resource's table, rendered from `schema.table`. The list state (page, sort,
// search, filters) lives only here, on the client (concept §13.3), so several tables on one page
// don't share it; the server gets it as a query string. The block may fix some filters (hidden
// here) and pick which of `schema.actions` it offers: buttons on each row, a bar for the selected
// rows, and buttons above the table for standalone ones. A row opens by its View / Edit buttons and its key's link
// (`ui.actions.column`), else by a click on it, where `table.opens` says (its view page, else its form, by default), the
// way the resource wants. In a master table (one with an `id`) a click selects the row for the details, and a button
// in the row opens it.
// A column with `props.filter` shows that filter in its header (a popover) instead of the toolbar, so
// the active filters are also listed above the table as chips.
import { t } from './i18n'
import { computed, inject, nextTick, onUnmounted, provide, reactive, ref, shallowRef, useId, useTemplateRef, watch, watchEffect } from 'vue'
import Checkbox from './ui/Checkbox.vue'
import Popover from './ui/Popover.vue'
import type { FieldSchema } from './renderer/protocol'
import type { JsonValue } from './renderer/protocol'
import {
  api, fileUrl, revisions, TableKey, viaQuery, type ActionSchema, type BulkResult, type Failure, type Key, type Errors, type Invalid, type ListPage, type Option, type PanelSchema,
  type Record, type Run, type TableBlock, type TableContext, type Values,
} from './api'
import { applicable } from './renderer/expr'
import { addDays, date, dayOf, display, linkOf, mondayOf, number } from './display'
import CustomCell from './CustomCell.vue'
import CellEdit from './CellEdit.vue'
import ValueLink from './ValueLink.vue'
import { useRouter } from './router'
import { PluginsKey } from './renderer/panel'
import { allowedActions, flash, useActions, useFitting } from './useActions'
import ActionButtons from './ActionButtons.vue'
import ButtonLabel from './ui/ButtonLabel.vue'
import ConfirmButton from './ui/ConfirmButton.vue'
import { DropdownMenuSeparator } from 'reka-ui'
import MenuItem from './ui/MenuItem.vue'
import Icon from './Icon.vue'
import ActionDialog from './ActionDialog.vue'
import FilterControl from './FilterControl.vue'
import CopyButton from './CopyButton.vue'
import { tableStore } from './tableStore'
import { tableLook } from './look'
import PanelSelect from './PanelSelect.vue'
import RelationshipSelect from './RelationshipSelect.vue'

/** `recordKey`: the page's record, for a relation manager (`record_filter`, `relation`); `owner`: its resource and
 * whether the user may update it, which linking records to it (`relation`) needs. `master`: a detail's master
 * table and its section's label; `below`: the tables chained under this one, if it's a master. */
const props = defineProps<{
  schema: PanelSchema
  block: TableBlock
  recordKey?: Key
  owner?: { resource: string; canUpdate: boolean }
  master?: { table: TableBlock; section?: string }
  heading?: string
  /** Under the heading: a lone table's section's. */
  description?: string
  below: string[]
}>()
const router = useRouter()
/** A block may show some of the table's columns, in its own order (`columns`). */
const picked = props.block.columns?.flatMap((key) => props.schema.table.columns.filter((column) => column.key === key))
const table = picked ? { ...props.schema.table, columns: picked } : props.schema.table
/** A table without keys (`keyed: false`) lists rows that can't be opened, picked or acted on: they're told apart by
 * their place on the page. */
const keyed = table.keyed !== false
/** The built-in `#` column, unless a column of the table already shows the key (`key_column`). */
const keyShown = keyed && !(table.key_column && table.columns.some((column) => column.key === table.key_column))
/** An unpaged table (`paginated: false`) gets every row at once: no pager. */
const paged = table.paginated !== false
/** Element ids must stay unique with several tables on a page. */
const id = useId()

/** The block's fixed filters, and the relation manager's: always sent, never shown. */
const fixed: { [key: string]: unknown } = { ...props.block.filters }
if (props.block.record_filter && props.recordKey !== undefined) fixed[props.block.record_filter] = props.recordKey
const link = props.block.master
// A has-many relation's foreign key is the page's record: no choice left to filter by.
const shownFilters: FieldSchema[] = table.filters.filter((filter) =>
  !(filter.key in fixed) && filter.key !== link?.filter && filter.key !== props.block.relation?.foreign_key)
/** Column key → the filter its header shows; those filters stay out of the toolbar. */
const inline = new Map(table.columns.flatMap((column) => {
  const filter = shownFilters.find((filter) => filter.key === column.props?.filter)
  return filter ? [[column.key, filter] as const] : []
}))
const toolbarFilters = shownFilters.filter((filter) => ![...inline.values()].includes(filter))

/** A detail's parent: the row selected in its master; until there is one, the detail has nothing to show. */
const masterKey = computed(() => (link ? router.route.value.select[link.block] : undefined))
const waiting = computed(() => !!link && masterKey.value === undefined)
/** The hint names the master by its section's label, else by its resource's. */
const masterLabel = ref(props.master?.section ?? link?.block)
if (props.master && !props.master.section) api.schema(props.master.table.resource).then((schema) => (masterLabel.value = schema.label))

/** A relation manager's `relation` of the page's record: the server narrows the list to it (`via`). */
const relation = props.block.relation && props.recordKey !== undefined && props.owner
  ? { ...props.block.relation, resource: props.owner.resource, record: props.recordKey }
  : undefined
const via = relation ? { resource: relation.resource, record: relation.record, relation: relation.name } : undefined

/** A many-to-many relation links and unlinks records of the page's record, if the user may update it. */
const linking = relation?.kind === 'many_to_many' && props.owner?.canUpdate ? relation : undefined
/** A link's own fields (`relation.pivot`): asked when attaching, shown after the columns, edited per row. */
const linkFields = relation?.pivot ?? []
/** A link value as shown: a toggle's as a boolean column's, an option's by its label. */
const linkCell = (field: FieldSchema, record: Record) => display(
  field.component === 'Toggle' ? 'BooleanColumn' : field.props?.options ? 'BadgeColumn' : field.component,
  record.pivot?.[field.key], (field.props?.options ?? []) as Option[])
/** A new record starts under its parent, e.g. `fill[category_id]=3`: the page's record or the master's row. */
const parent = computed(() => {
  if (props.block.record_filter && props.recordKey !== undefined) return { [props.block.record_filter]: props.recordKey }
  if (relation?.foreign_key) return { [relation.foreign_key]: relation.record }
  if (link && masterKey.value !== undefined) return { [link.filter]: masterKey.value }
  return undefined
})

/** This table is a master: its row clicks select, in the URL, for the details anywhere on the page. */
const chosen = computed(() => (props.block.id ? router.route.value.select[props.block.id] : undefined))
function choose(id: Key) {
  router.selectRow(props.block.id!, chosen.value === id ? null : id, props.below)
}

/** `{ price: { min: 5 } }` → `filter[price][min]=5`, the shape the filter UI sends. */
function setFixed(params: URLSearchParams, param: string, value: unknown) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, nested] of Object.entries(value)) if (nested !== undefined) setFixed(params, `${param}[${key}]`, nested)
  } else params.set(param, String(value))
}

/** The resource's own index table keeps its list state in the URL; a table among others on a page, or under a
 * record, keeps it here only. */
const inUrl = router.route.value.resource === props.schema.resource && !router.route.value.form && !props.recordKey && !link && !props.block.id
const fromUrl = inUrl ? router.listQuery() : new URLSearchParams()
const store = tableStore(router.route.value, props.block.id ?? props.schema.resource)
/** Kept filters, search and sort start the table; a link that says its own wins. */
const remembered = store.get<string>('filters')
const initial = remembered !== undefined && ![...fromUrl.keys()].some((param) => param !== 'page' && param !== 'per_page')
  ? new URLSearchParams(remembered)
  : fromUrl

const page = ref(Number(fromUrl.get('page')) || 1)
/** The block's page size over its table's. */
const ownPerPage = props.block.per_page ?? table.per_page
const perPage = ref(Number(fromUrl.get('per_page')) || store.get<number>('per_page') || ownPerPage)
const sort = ref(initial.get('sort') ?? '') // `price`, `-price` or none
const search = ref(initial.get('search') ?? '')
/** Filter values keyed by their query parameter, e.g. `filter[price][min]`. Blank means unset. */
const filters = reactive<{ [param: string]: string }>(
  Object.fromEntries([...initial].filter(([param]) => shownFilters.some((filter) => param.startsWith(`filter[${filter.key}]`)))),
)
// A filter starts on its `default`, unless the URL says otherwise: there a cleared one stays as `filter[key]=`.
for (const filter of shownFilters) {
  const own = (param: string) => param.startsWith(`filter[${filter.key}]`)
  const start = new URLSearchParams()
  if (filter.props?.default === undefined || Object.keys(filters).some(own)) continue
  setFixed(start, `filter[${filter.key}]`, filter.props?.default)
  for (const [param, value] of start) filters[param] = value
}

const result = shallowRef<ListPage | null>(null)
const errors = shallowRef<Errors | null>(null)

// Another master row is another list: its first page, not the old one's page number, and none of the old
// one's rows picked (a bulk action would reach them). Declared before the loading watch, so the reload already
// asks for page 1.
watch(masterKey, () => {
  page.value = 1
  clearSelection()
})

const query = computed(() => {
  if (waiting.value) return null
  const params = new URLSearchParams(paged ? { page: String(page.value), per_page: String(perPage.value) } : {})
  if (sort.value) params.set('sort', sort.value)
  if (search.value) params.set('search', search.value)
  for (const [param, value] of Object.entries(filters)) if (value !== '') params.set(param, value)
  for (const [key, value] of Object.entries(fixed)) setFixed(params, `filter[${key}]`, value)
  if (link) params.set(`filter[${link.filter}]`, masterKey.value!)
  if (via) for (const [param, value] of viaQuery(via)) params.set(param, value)
  return params.toString()
})

// Only what differs from the defaults goes in the URL: a fresh index stays a bare path.
if (inUrl) {
  watch(query, () => {
    const list = new URLSearchParams()
    if (page.value > 1) list.set('page', String(page.value))
    if (perPage.value !== ownPerPage) list.set('per_page', String(perPage.value))
    for (const [param, value] of listState()) list.set(param, value)
    router.setListQuery(list)
  }, { immediate: true }) // immediate: a filter that starts on its default shows in the URL, so a link keeps it
}

/** Whether `param` is a filter's that starts set: cleared, it stays in the URL, or a reload would set it again. */
function startsSet(param: string) {
  return shownFilters.some((filter) => filter.props?.default !== undefined && param.startsWith(`filter[${filter.key}]`))
}

/** The sort, search and filters that differ from the defaults: what the URL and "Remember filters" keep. */
function listState() {
  const list = new URLSearchParams()
  if (sort.value) list.set('sort', sort.value)
  if (search.value) list.set('search', search.value)
  for (const [param, value] of Object.entries(filters)) if (value !== '' || startsSet(param)) list.set(param, value)
  return list
}

/** A reload keeps the old rows until the new ones come; only one slower than this dims them, so a quick
 * answer doesn't flicker. */
const SLOW_MS = 150
const slow = ref(false)
let latest = 0
/** A request is out; `quiet`: the next load is a `refresh`, which never dims the rows. */
let loading = false
let quiet = false
/** Bumped by `refresh`: the same query again. */
const ticks = ref(0)
// `revisions`: the same query again after a save or an action changed rows, here or in another block.
watch([query, () => revisions[props.schema.resource], ticks], async ([query]) => {
  const request = ++latest
  const dims = !quiet
  quiet = false
  slow.value = false
  if (query === null) return void (result.value = null)
  loading = true
  const timer = dims ? setTimeout(() => (slow.value = request === latest), SLOW_MS) : undefined
  try {
    const page = await api.records(props.schema.resource, new URLSearchParams(query))
    if (request !== latest) return // a slower, older answer mustn't win
    result.value = page
    errors.value = null
  } catch (error) {
    if (!(error as Invalid).errors) throw error
    if (request === latest) errors.value = (error as Invalid).errors
  } finally {
    clearTimeout(timer)
    if (request === latest) [slow.value, loading] = [false, false]
  }
}, { immediate: true })

// `table.refresh` (30): the shown page again every N seconds, but only while nobody is looking at something
// else or working on these rows: not in a hidden tab, under a dialog (a form, an action's), with rows selected,
// or while a request is out. Rows keep their elements by key, so only a new row fades in.
if (table.refresh) {
  const timer = setInterval(() => {
    if (document.hidden || !router.shown.value || loading || selectedCount.value > 0 || document.querySelector('[role="dialog"]')) return
    quiet = true
    ticks.value++
  }, table.refresh * 1000)
  onUnmounted(() => clearInterval(timer))
}

// A named table tells the page what it selects (`filter[…]`, `search`), for the metrics linked to it (30).
if (props.block.id) {
  const block = props.block.id
  watchEffect(() => {
    const params = new URLSearchParams(query.value ?? '')
    for (const param of ['page', 'per_page', 'sort']) params.delete(param)
    router.tables[block] = params.toString()
  })
  onUnmounted(() => delete router.tables[block])
}


/** Anything that changes which rows match starts again from page 1, and "all matching" no longer means the same rows. */
function narrow(apply: () => void) {
  apply()
  page.value = 1
  allMatching.value = false
}

function toggleSort(column: FieldSchema) {
  if (!column.props?.sortable) return
  const key = column.key
  const current = currentSort()
  // Back to none, unless none means this very column (the table's default): then it only flips.
  const next = current === key ? `-${key}` : current === `-${key}` ? '' : key
  narrow(() => (sort.value = next === '' && table.default_sort?.replace(/^-/, '') === key ? key : next))
}

/** The URL's sort, else the order the server lists in without one. */
function currentSort() {
  return sort.value || table.default_sort || ''
}

function ariaSort(key: string) {
  const current = currentSort()
  return current === key ? 'ascending' : current === `-${key}` ? 'descending' : undefined
}

let typing: ReturnType<typeof setTimeout> | undefined
function typeSearch(text: string) {
  clearTimeout(typing)
  typing = setTimeout(() => narrow(() => (search.value = text.trim())), 300)
}

const paramsOf = (filter: FieldSchema) => Object.keys(filters).filter((param) => param.startsWith(`filter[${filter.key}]`))
const isActive = (filter: FieldSchema) => paramsOf(filter).some((param) => filters[param] !== '')
const parentsOf = (filter: FieldSchema) => (filter.props?.depends_on as string[] | undefined) ?? []

/** Unsets a filter and, down the chain, the filters that depend on it (the server forbids cycles). */
function clear(filter: FieldSchema) {
  if (filter.props?.required) return
  for (const param of paramsOf(filter)) filters[param] = ''
  for (const child of shownFilters) if (parentsOf(child).includes(filter.key)) clear(child)
}

/** A changed parent resets its children: their old value may no longer be among their options. */
function setFilter(filter: FieldSchema, param: string, value: string) {
  if ((filters[param] ?? '') === value) return
  narrow(() => {
    for (const child of shownFilters) if (parentsOf(child).includes(filter.key)) clear(child)
    filters[param] = value
  })
}

// Plugins' components in the table (`useTable`) read and set its query as its own controls do.
const tableContext: TableContext = {
  resource: props.schema.resource,
  get values() {
    return { ...filters, ...(search.value && { search: search.value }), ...(sort.value && { sort: sort.value }) }
  },
  set(param, value) {
    if (param === 'search' || param === 'sort') return narrow(() => ((param === 'search' ? search : sort).value = value))
    const filter = shownFilters.find((filter) => param.startsWith(`filter[${filter.key}]`))
    if (filter) setFilter(filter, param, value)
  },
  query: () => listQuery(),
  reload: () => ticks.value++,
}
provide(TableKey, tableContext)
/** What plugins add to the toolbar (`table.toolbar`). */
const toolbarParts = (inject(PluginsKey) ?? []).flatMap((plugin) => plugin.zones?.['table.toolbar'] ?? [])

function clearAll() {
  narrow(() => shownFilters.forEach(clear))
}

/** The server's own text for the value (`_display`) wins over the client's formatting. */
const cell = (column: FieldSchema, record: Record) =>
  record.display?.[column.key] ?? display(column.component, record.values[column.key], column.component === 'BadgeColumn' ? options(column) : [], column.props?.timezone as string | undefined)

const summaryNames: { [summary: string]: string } = { sum: 'Sum', avg: 'Average' }

/** A column's summaries as [name, text]: the server's name for one (false: none), else the client's own. */
function summary(column: FieldSchema) {
  const labels = (column.props as { summary_labels?: { [summary: string]: string | false } } | undefined)?.summary_labels ?? {}
  const format = (value: number | null | undefined) => (value == null ? '—' : number.format(value))
  return Object.entries(result.value?.summaries[column.key] ?? {})
    .map(([key, value]) => [key, labels[key] ?? t(summaryNames[key] ?? key), format(value)] as const)
}

const offered = props.block.actions
// Rows without keys take only standalone actions: those run on the list (a report's export). A form action
// (`fills`) shows in the record form instead.
const actions = (offered ? props.schema.actions.filter((action) => offered.includes(action.name)) : props.schema.actions)
  .filter((action) => (keyed || action.target === 'standalone') && !action.fills)
// A record action shows on the rows unless it says elsewhere (`display.on`).
const recordActions = actions.filter((action) => action.target === 'record' && (action.display?.on?.includes('table') ?? true))
const bulkActions = actions.filter((action) => action.target === 'bulk')
const standaloneActions = actions.filter((action) => action.target === 'standalone')

/** The card's actions keep one row at its right; what doesn't fit goes to its `⋯` menu. */
const cardButtons = useFitting(useTemplateRef<HTMLElement>('cardActions'), () => standaloneActions)

/** `table-layout: fixed` takes a column's `width` as given; the rest share what is left. Below the sum of the
 * fixed widths and a floor for each of the others, the table scrolls inside its block instead of squeezing. */
const SHARED_MIN = '6rem'
/** The user's own widths, as shares, over the server's. */
const widths = reactive<{ [key: string]: number }>({ ...store.get<{ [key: string]: number }>('widths') })
/** Shares count among the shown columns only: hiding one widens the rest in proportion, and a column shown with
 * no share of its own takes the others' average. */
const percents = computed(() => {
  const shown = columns.value.map((column) => column.key)
  const known = shown.filter((key) => widths[key])
  if (!known.length) return {} as { [key: string]: number }
  const sum = known.reduce((total, key) => total + widths[key], 0)
  const average = sum / known.length
  const whole = sum + (shown.length - known.length) * average
  return Object.fromEntries(shown.map((key) => [key, Math.round((widths[key] ?? average) / whole * 1000) / 10]))
})
/** The # column keeps a fixed width; the user's own is in pixels, under `#` with the shares. */
const keyWidth = computed(() => (widths['#'] ? `${widths['#']}px` : '4rem'))
const widthOf = (column: FieldSchema) => (percents.value[column.key] ? `${percents.value[column.key]}%` : column.props?.width as string | undefined)

/** Columns the user hid, or by default those that start hidden (`toggleable: hidden`). */
const hidden = ref(new Set(store.get<string[]>('hidden') ?? table.columns.filter((column) => column.props?.toggleable === 'hidden').map((column) => column.key)))
const columns = computed(() => table.columns.filter((column) => !hidden.value.has(column.key)))
const toggleable = table.columns.filter((column) => column.props?.toggleable)
function toggleColumn(key: string, shown: boolean) {
  const next = new Set(hidden.value)
  if (shown) next.delete(key)
  else next.add(key)
  hidden.value = next
}
/** The table's look, the theme's defaults filled in; it follows a theme switch. */
const ui = computed(() => tableLook(table.ui))
const pickedDensity = ref(store.get<string>('density'))
const density = computed({ get: () => pickedDensity.value ?? ui.value.density, set: (value: string) => (pickedDensity.value = value) })

/** Each choice is kept only when the user ticks it, as it is then: a later change (a stray drag) isn't kept until
 * they tick again. Unticking forgets it and leaves the table as it is. */
const choices = {
  filters: () => listState().toString(),
  hidden: () => [...hidden.value].sort(),
  density: () => density.value,
  per_page: () => perPage.value,
  widths: () => Object.fromEntries(Object.entries(widths).sort()),
}
type Choice = keyof typeof choices
const kept = reactive(Object.fromEntries(Object.keys(choices).map((name) => [name, store.get(name)])) as { [name in Choice]?: unknown })
/** Not kept, kept as it is now, or kept but changed since (`indeterminate`). */
function keptState(name: Choice): boolean | 'indeterminate' {
  if (kept[name] === undefined) return false
  return JSON.stringify(kept[name]) === JSON.stringify(choices[name]()) || 'indeterminate'
}
/** Changed since: keep it as it is now; kept as it is: forget it. */
function toggleKept(name: Choice) {
  kept[name] = keptState(name) === true ? undefined : choices[name]()
  store.set(name, kept[name])
  const choice = t(({ filters: 'Filters', hidden: 'Columns', density: 'Density', per_page: 'Rows per page', widths: 'Column widths' } as const)[name])
  flash(t(kept[name] === undefined ? '{choice}: forgotten.' : '{choice}: saved.', { choice }))
}
const keptTitle = (name: Choice) => t(({ false: 'Not saved', true: 'Saved', indeterminate: 'Saved, then changed: tick to save this' } as const)[String(keptState(name)) as 'false'])

/** Dragging a header's edge moves the border between it and the next column. Every column's width becomes a
 * share of the table, so the layout holds on another screen and the total stays the same. */
function resize(key: string, event: PointerEvent) {
  const th = (event.target as HTMLElement).closest('th')!
  const whole = th.closest('table')!.getBoundingClientRect().width
  const percent = (px: number) => Math.round(px / whole * 1000) / 10
  const cells = [...th.parentElement!.children] as HTMLElement[]
  const start: { [key: string]: number } = {}
  columns.value.forEach((column, i) => (start[column.key] = cells[i + (bulkActions.length ? 1 : 0) + (keyShown ? 1 : 0)].getBoundingClientRect().width))
  const keys = columns.value.map((column) => column.key)
  const next = keys[keys.indexOf(key) + 1]
  const from = event.clientX
  const MIN = 48
  const move = (moved: PointerEvent) => {
    let delta = moved.clientX - from
    delta = Math.max(MIN - start[key], next ? Math.min(delta, start[next] - MIN) : delta)
    for (const k of keys) widths[k] = percent(start[k] + (k === key ? delta : k === next ? -delta : 0))
  }
  const stop = () => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', stop)
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', stop)
}

function resizeKey(event: PointerEvent) {
  const start = (event.target as HTMLElement).closest('th')!.getBoundingClientRect().width
  const from = event.clientX
  const move = (moved: PointerEvent) => (widths['#'] = Math.round(Math.max(32, start + moved.clientX - from)))
  const stop = () => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', stop)
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', stop)
}

/** The form field a column's cell edits (`edit`), when this user may change it on this record; the server checks
 * again. */
function editField(column: FieldSchema, record: Record) {
  const key = column.props?.edit as string | undefined
  const field = key ? props.schema.form.find((field) => field.key === key) : undefined
  return keyed && field && record.can.update && field.props?.editable === undefined ? field.key : undefined
}
/** What plugins add to each cell (`table.cell`). */
const cellParts = (inject(PluginsKey) ?? []).flatMap((plugin) => plugin.zones?.['table.cell'] ?? [])
/** The cell whose edit is open, as `record id` + column key: one at a time. */
const editing = ref<string | null>(null)
const cellOf = (record: Record, column: FieldSchema) => `${record.id}/${column.key}`
/** The cell just saved: it lights up for a moment, and the toast says so (for a screen reader too). */
const saved = ref<string | null>(null)
let savedTimer: ReturnType<typeof setTimeout> | undefined
function cellSaved(record: Record, column: FieldSchema) {
  editing.value = null
  saved.value = cellOf(record, column)
  flash(t('{field} of {record} saved.', { field: String(column.props?.label ?? column.key), record: nameOf(record) }))
  clearTimeout(savedTimer)
  savedTimer = setTimeout(() => (saved.value = null), 1200)
}
onUnmounted(() => clearTimeout(savedTimer))
/** The row's buttons (each action or group menu, and a master's Open) would wrap in a shared share: their
 * column gets room for them, guessed per button. */
/** Rows open by their View / Edit / Delete icons, not a click (`ui.actions.column`, those it lists); their actions share
 * one menu. A master's row still selects. */
const columnButtons = keyed && !props.block.id ? table.ui.actions?.column : undefined
const opensByButtons = columnButtons !== undefined
const shows = (button: 'view' | 'edit' | 'delete') => columnButtons?.includes(button) ?? false
/** Where a row opens (`table.opens`): the view page unless the table says, which without an infolist is the form; who may
 * not edit the record views it. */
function opensAt(record: Record) {
  const opens = table.opens ?? 'view'
  const viewed = props.schema.infolist !== undefined
  return opens === 'edit' && viewed && !record.can.update ? 'view' : opens === 'view' && !viewed ? 'edit' : opens
}
const openRow = (record: Record) => router.openAt(props.schema, record.id, opensAt(record), props.block.open)
/** With no click on the row to open it, its key does. */
const keyLink = (record: Record) => (opensByButtons ? { resource: props.schema.resource, record: record.id, opens: opensAt(record) } : undefined)
/** `ui.actions.menu`: View / Edit / Delete head the row's menu instead of showing as icons. */
const inMenu = opensByButtons && table.ui.actions?.menu === true
/** View when there's a view page, or the form isn't one this table shows (or the user may edit). */
const viewable = (record: Record) => shows('view') && (props.schema.infolist !== undefined || !record.can.update || !shows('edit'))
const rowButtons = !keyed ? 0 : opensByButtons ? (inMenu || recordActions.length || linking ? 1 : 0)
  : new Set(recordActions.map((action) => (action.display?.group ? `group:${action.display.group}` : action.name))).size + (props.block.id ? 1 : 0)
    + (linking ? 1 : 0) + (linking && linkFields.length ? 1 : 0)
/** A row's icons in an actions column: View / Edit / Delete as it may, and the menu when it has one. */
const basicsOf = (record: Record) =>
  Number(viewable(record)) + Number(shows('edit') && record.can.update) + Number(shows('delete') && record.can.delete)
/** The row's ⋯ is there only with something in it: its actions, Detach, or (`ui.actions.menu`) View / Edit / Delete. */
const hasMenu = (record: Record) => actionsOf(record).length > 0 || !!linking || (inMenu && basicsOf(record) > 0)
const iconsOf = (record: Record) => (inMenu ? 0 : basicsOf(record)) + Number(hasMenu(record))
/** The column fits the row with the most icons on this page (room for one while it loads): an icon button is
 * 32px (a 14px icon, 8px padding and a 1px border each side), in px since the header's smaller font would shrink `em`. */
const actionsWidth = computed(() => opensByButtons
  ? `calc(${rows.value.length ? Math.max(...rows.value.map(iconsOf)) : 1} * 32px + 20px)`
  : rowButtons ? `calc(${rowButtons} * 5rem + 1rem)` : undefined)
const minWidth = computed(() => `calc(${[
  ...(bulkActions.length ? ['2.5rem'] : []), ...(keyShown ? [keyWidth.value] : []),
  ...columns.value.flatMap((column) => widthOf(column)?.endsWith('%') ? [] : widthOf(column) ?? []),
  ...(actionsWidth.value ? [actionsWidth.value] : []),
  `${columns.value.filter((column) => !widthOf(column) || widthOf(column)!.endsWith('%')).length} * ${SHARED_MIN}`,
].join(' + ')})`)

const selected = shallowRef(new Set<Key>())
/** Every record the list query matches is selected, on every page (29): bulk actions send the query, not ids. */
const allMatching = ref(false)
// A keyless row has only `values` and `display`; everything that reads its `id`, `can` or `title` waits on `keyed`.
const rows = computed(() => (result.value?.data ?? []) as Record[])
const total = computed(() => result.value?.meta.filtered ?? 0)
const isSelected = (id: Key) => allMatching.value || selected.value.has(id)
const allSelected = computed(() => rows.value.length > 0 && rows.value.every((record) => isSelected(record.id)))
const selectedCount = computed(() => (allMatching.value ? total.value : selected.value.size))
/** The page is all picked, but the list holds more: offer them all. */
const offerAll = computed(() => allMatching.value || (allSelected.value && total.value > rows.value.length))
/** The select-all box: checked, unchecked, or `indeterminate` while only some rows are picked. */
const selectAllState = computed(() => (allSelected.value ? true : selected.value.size > 0 ? 'indeterminate' : false))

/** Unpicking a row while all match leaves "all matching": the rest of this page stays picked. */
function toggle(id: Key) {
  const next = allMatching.value ? new Set(rows.value.map((record) => record.id)) : new Set(selected.value)
  allMatching.value = false
  if (!next.delete(id)) next.add(id)
  selected.value = next
}

function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(rows.value.map((record) => record.id))
  allMatching.value = false
}

function clearSelection() {
  selected.value = new Set()
  allMatching.value = false
}

const { pending, notice, start, startOn, settle, fail, reload } = useActions()

/** The row whose Delete was picked in its menu; it outlives the dialog, which closes before its confirm fires. */
const deleting = ref<Record | null>(null)
const confirmingDelete = ref(false)

/** The row's Delete: to the trash, or for good where there's none; the tables reload by `revisions`. */
async function remove(record: Record) {
  try {
    await api.delete(props.schema.resource, record.id, false)
    notice.value = { text: t('Deleted.'), warning: false }
  } catch (error) {
    fail(error)
  }
}

/** A record by its title, else by its key. */
const nameOf = (record: Record) => record.title ?? `#${record.id}`

/** The row's actions: those the server says this user may run on it now (`can.actions`); a server that doesn't
 * say offers them all while the record may be changed. */
const actionsOf = (record: Record) => allowedActions(record, recordActions)

function runOnRecord(action: ActionSchema, record: Record) {
  startOn(action, props.schema.resource, record.id, `${action.label} ${nameOf(record)}`, async (values) => {
    const effect = await api.recordAction(props.schema.resource, record, action.name, values)
    await settle(effect, `${action.label} ${nameOf(record)}: done.`, { resource: props.schema.resource, id: record.id })
  })
}

/** A bulk action no selected row allows is disabled: today that is Delete, which each row says (`can.delete`).
 * With "all matching" the rows aren't all here, so the server decides. */
function bulkDisabled(action: ActionSchema) {
  if (selectedCount.value === 0) return true
  if (action.name !== 'delete' || allMatching.value) return false
  return !rows.value.some((record) => selected.value.has(record.id) && record.can.delete)
}

/** "+ New" makes a record of a has-many (or morph-many) relation, which the server ties to the page's record; a
 * many-to-many one is attached instead. */
const creates = props.schema.can.create && relation?.kind !== 'many_to_many'
const toAttach = ref<Key | null>(null)

async function attach() {
  if (!linking || toAttach.value === null) return
  const ids = [toAttach.value]
  const link = async (values?: Values) => {
    await api.attach(linking.resource, linking.record, linking.name, props.schema.resource, ids, values)
    toAttach.value = null
  }
  // A link with fields of its own asks for them first, in the action dialog.
  if (relation?.pivot) start({ name: 'attach', label: t('Attach'), target: 'record', form: relation.pivot }, t('Attach {label}', { label: props.schema.label }), link)
  else await link()
}

function editLink(record: Record) {
  if (!linking || !relation?.pivot) return
  start({ name: 'link', label: t('Save'), target: 'record', form: relation.pivot }, t('Edit link of {record}', { record: nameOf(record) }),
    async (values) => { await api.updateLink(linking.resource, linking.record, linking.name, props.schema.resource, record.id, values) }, record.pivot)
}

async function detach(record: Record) {
  if (!linking) return
  await api.detach(linking.resource, linking.record, linking.name, props.schema.resource, [record.id])
  flash(t('{record} detached.', { record: nameOf(record) }))
}

/** The table's list query without paging: an action given it (export) works on every page of what the table shows. */
function listQuery() {
  const params = new URLSearchParams(query.value ?? '')
  params.delete('page')
  params.delete('per_page')
  return params.toString()
}

function runStandalone(action: ActionSchema) {
  start(action, action.label, async (values) => {
    const answer = await api.standaloneAction(props.schema.resource, action.name, values, listQuery())
    if ('run' in answer) follow(action, answer.run).catch(fail)
    else await settle(answer.effect, `${action.label}: done.`)
  })
}

function runOnSelected(action: ActionSchema) {
  // The query is the one at the click; the server reads its records when it runs (a queued one, in the worker).
  const records = allMatching.value ? { query: listQuery() } : [...selected.value]
  start(action, `${action.label} · ${selectedCount.value} selected`, async (values) => {
    const answer = await api.bulkAction(props.schema.resource, action.name, records, values)
    clearSelection()
    if ('run' in answer) follow(action, answer.run).catch(fail)
    else report(action, answer)
  })
}

/** Polls a queued action's run, showing progress, until it finishes. */
async function follow(action: ActionSchema, id: string) {
  for (;;) {
    const run = await api.run(id)
    if (run.status === 'completed' || run.status === 'failed') return report(action, run)
    notice.value = { text: t('{action}: {status}, {done} of {total}…', { action: action.label, status: t(run.status), done: run.succeeded + run.failed, total: run.total }), warning: false }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}

/** The protocol's failure reasons in words; any other reason is shown as it came. */
const reasons: { [reason: string]: string } = {
  in_use: 'in use by other records',
  deleted: 'already deleted',
  not_deleted: 'not deleted',
}

function failureText(failure: Failure) {
  if ('row' in failure) return t('Row {row}: {errors}', { row: failure.row, errors: Object.values(failure.errors).map((messages) => messages[0]).join(' ') })
  return `#${failure.id}: ${reasons[failure.reason] ? t(reasons[failure.reason]!) : failure.reason}.`
}

function report(action: ActionSchema, result: BulkResult | Run) {
  const broke = 'status' in result && result.status === 'failed' ? ` ${t('The run stopped on an error.')}` : ''
  notice.value = {
    text: t('{action}: {done} of {total} done.', { action: action.label, done: result.succeeded, total: result.total }) + broke,
    warning: result.failed > 0 || !!broke,
    lines: result.failures.map(failureText),
    file: 'file' in result ? result.file : undefined,
  }
  api.touch(props.schema.resource)
}

/** A filter's current value by key, for the filters that depend on it: chosen, fixed by the block, or the master's row. */
function filterValue(key: string): string | null {
  if (filters[`filter[${key}]`]) return filters[`filter[${key}]`]!
  if (key in fixed) return String(fixed[key])
  return key === link?.filter ? masterKey.value ?? null : null
}
const parentValues = (filter: FieldSchema) => Object.fromEntries(parentsOf(filter).map((key) => [key, filterValue(key)]))

/** Filter options from the schema, narrowed by `depends`, or from the server when the filter has `optionsUrl`:
 * loaded once, and again whenever a filter it depends on changes. */
const remoteOptions = reactive<{ [key: string]: Option[] }>({})
for (const filter of shownFilters) {
  const url = filter.props?.optionsUrl
  if (typeof url !== 'string') continue
  let latest = 0
  watch(() => JSON.stringify(parentValues(filter)), async () => {
    const request = ++latest
    const found = await api.options(url, { depends: parentValues(filter) })
    if (request === latest) remoteOptions[filter.key] = found // a slower, older answer mustn't win
  }, { immediate: true })
}
const options = (field: FieldSchema) => {
  const fromSchema = field.props?.options as Option[] | undefined
  return fromSchema ? applicable(fromSchema, parentValues(field)) : remoteOptions[field.key] ?? []
}
const yesNo = (): Option[] => [{ value: 'true', label: t('Yes') }, { value: 'false', label: t('No') }]

/** What a chip says after the filter's label. */
function describe(filter: FieldSchema) {
  const value = filters[`filter[${filter.key}]`]
  if (filter.component === 'BooleanFilter') return yesNo().find((o) => o.value === value)?.label ?? value
  if (filter.component === 'RangeFilter') {
    const min = filters[`filter[${filter.key}][min]`], max = filters[`filter[${filter.key}][max]`]
    return min && max ? `${min} – ${max}` : min ? `≥ ${min}` : `≤ ${max}`
  }
  if (filter.component === 'DateFilter') {
    if (!filter.props?.week) return date(value)
    const monday = mondayOf(value)
    return `${date(monday)} – ${date(addDays(monday, 6))}`
  }
  if (filter.component === 'DateRangeFilter') {
    // The days the user picked: `before` is the day after the last one, and a moment its start.
    const zone = filter.props?.timezone as string | undefined
    const dayOfBound = (value: string) => (filter.props?.time === true ? dayOf(value, zone) : value)
    const from = filters[`filter[${filter.key}][from]`], before = filters[`filter[${filter.key}][before]`]
    const shownFrom = from ? date(dayOfBound(from)) : ''
    const to = before ? date(addDays(dayOfBound(before), -1)) : ''
    if (shownFrom && to) return `${shownFrom} – ${to}`
    return shownFrom ? `≥ ${shownFrom}` : `≤ ${to}`
  }
  const option = options(filter).find((o) => o.value === value)?.label ?? result.value?.chips?.[filter.key]
  // A plugin's value may be a long query: the chip shows its start, unless the server words it.
  return option ?? (value.length > 40 ? `${value.slice(0, 40)}…` : value)
}
/** Narrow screens only: the toolbar's filters fold behind a button; the chips still show what is active. */
const filtersOpen = ref(false)
const chips = computed(() => shownFilters.filter(isActive).map((filter) => ({ filter, text: `${label(filter)}: ${describe(filter)}` })))
/** Some chip can be removed: a required filter's can't. */
const clearable = computed(() => chips.value.some((chip) => !chip.filter.props?.required))
const perPageOptions = computed<Option[]>(() => [...new Set([...(table.ui.per_page_options ?? []), ownPerPage])].sort((a, b) => a - b)
  .map((n) => ({ value: String(n), label: t('{count} / page', { count: n }) })))
/** The cells before the first column (Select, #) stay with it when it's sticky: their widths say where it starts. */
const lead = computed(() => [bulkActions.length ? '2.5rem' : '', keyShown ? keyWidth.value : ''].filter(Boolean))
const leadStyle = computed(() => ({ '--sticky-2': lead.value[0], '--sticky-3': lead.value.length === 2 ? `calc(${lead.value[0]} + ${lead.value[1]})` : undefined }))
const label = (field: FieldSchema) => String(field.props?.label ?? field.key)

/** `34 rows`, or narrowed `34 of 340 rows`. The server counts every record without the filters the table sends,
 * so a table narrowed by its block (fixed filters, a master, a record) leaves the total out. */
const ownsFilters = !Object.keys(fixed).length && !link
const rowsCount = (meta: ListPage['meta']) => meta.total !== undefined && ownsFilters
  ? t('{count} of {total} rows', { count: meta.filtered, total: meta.total })
  : t('{count} rows', { count: meta.filtered })

/** The row whose form is open, to mark it. */
const openId = computed(() => {
  const form = router.route.value.overlay ?? router.route.value.form
  return form?.resource === props.schema.resource ? form.id : null
})
</script>

<template>
  <div class="panel-card" data-part="table" :data-resource="schema.resource" :data-block="block.id" :data-state="slow ? 'loading' : undefined"
    :data-density="density" :data-sticky-header="ui.sticky.header || undefined">
    <!-- The card's actions stand at its heading's right, or end the toolbar when it has none. -->
    <div v-if="heading" data-part="head">
      <h2 data-part="heading">{{ heading }}</h2>
      <!-- With no master row yet there's no list for them to run on. -->
      <span v-if="standaloneActions.length || creates" ref="cardActions" data-part="card-actions">
        <ActionButtons :actions="cardButtons" :disabled="waiting" @run="runStandalone" />
        <button v-if="creates" class="panel-button" data-part="create" @click="router.openForm(schema, null, parent, block.open?.form, via)">
          <ButtonLabel icon="plus" :label="t('New')" />
        </button>
      </span>
    </div>
    <p v-if="description" data-part="description">{{ description }}</p>
    <p v-if="waiting" data-part="hint">Select a row in {{ masterLabel }}</p>
    <template v-else>
      <div class="panel-toolbar">
        <!-- No label above it: the placeholder says what it is, so it sits in one row with the buttons. -->
        <span v-if="table.ui.search" class="panel-field" data-part="search">
          <input data-part="control" type="search" :placeholder="t('Search')" :aria-label="t('Search')" :value="search"
            @input="typeSearch(($event.target as HTMLInputElement).value)" />
        </span>
        <Popover v-if="ui.filters.menu && shownFilters.length" class="panel-button" data-variant="ghost" data-part="filters-menu"
          content-class="panel-filter-popover panel-filters-menu">
          <template #trigger>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 3h12l-4.5 5.5V13l-3 1.5V8.5z" fill="currentColor" /></svg>
            <span :class="{ 'panel-sr-only': !ui.filters.label }">{{ t('Filters') }}</span><span v-if="ui.filters.count && chips.length" data-part="count">{{ chips.length }}</span>
          </template>
          <FilterControl v-for="filter in shownFilters" :key="filter.key" :filter="filter" :options="options(filter)"
            :values="filters" :resource="schema.resource" :id="`${id}-menu-${filter.key}`" @set="(param: string, value: string) => setFilter(filter, param, value)" />
          <button v-if="clearable" type="button" class="panel-button" data-variant="ghost" data-part="clear" @click="clearAll">{{ t('Clear all') }}</button>
        </Popover>
        <template v-else-if="toolbarFilters.length">
          <button type="button" class="panel-button" data-variant="ghost" data-part="filters-toggle"
            :aria-expanded="filtersOpen" :aria-controls="`${id}-filters`" @click="filtersOpen = !filtersOpen">
            <span :class="{ 'panel-sr-only': !ui.filters.label }">{{ t('Filters') }}</span><span v-if="ui.filters.count && chips.length" data-part="count">{{ chips.length }}</span>
          </button>
          <div :id="`${id}-filters`" data-part="filters" :data-state="filtersOpen ? 'open' : 'closed'">
            <FilterControl v-for="filter in toolbarFilters" :key="filter.key" :filter="filter" :options="options(filter)"
              :values="filters" :resource="schema.resource" :id="`${id}-${filter.key}`" @set="(param: string, value: string) => setFilter(filter, param, value)" />
          </div>
        </template>
        <component :is="part" v-for="(part, index) in toolbarParts" :key="index" :schema="schema" :table="tableContext" />
        <template v-if="!heading"><span v-if="standaloneActions.length || creates" ref="cardActions" data-part="card-actions">
            <ActionButtons :actions="cardButtons" @run="runStandalone" />
            <button v-if="creates" class="panel-button" data-part="create" @click="router.openForm(schema, null, parent, block.open?.form, via)">
              <ButtonLabel icon="plus" :label="t('New')" />
            </button>
          </span></template>
      </div>

      <div v-if="ui.filters.chips && chips.length" class="panel-chips" role="group" :aria-label="t('Active filters')">
        <span v-for="chip in chips" :key="chip.filter.key" data-part="chip">
          {{ chip.text }}
          <button v-if="!chip.filter.props?.required" type="button" data-part="remove" :aria-label="t('Remove filter {filter}', { filter: chip.text })"
            @click="narrow(() => clear(chip.filter))">×</button>
        </span>
        <button v-if="clearable && !ui.filters.menu" type="button" class="panel-button" data-variant="ghost" @click="clearAll">{{ t('Clear all') }}</button>
      </div>

      <!-- The bar shows once rows are picked: until then its buttons would only stand disabled. -->
      <p v-if="bulkActions.length && selectedCount > 0" class="panel-actions" data-part="bulk">
        <span>{{ selectedCount }} selected</span>
        <ActionButtons :actions="bulkActions" :disabled="bulkDisabled" @run="runOnSelected" />
      </p>
      <p v-if="bulkActions.length && offerAll" class="panel-notice" data-part="select-all" :data-state="allMatching ? 'all' : 'page'">
        <template v-if="allMatching">
          All {{ total }} are selected.
          <button type="button" class="panel-button" data-variant="ghost" @click="clearSelection">{{ t('Clear selection') }}</button>
        </template>
        <template v-else>
          All {{ rows.length }} on this page are selected.
          <button type="button" class="panel-button" data-variant="ghost" @click="allMatching = true">Select all {{ total }}</button>
        </template>
      </p>
      <div v-if="notice" class="panel-notice" role="status" :data-state="notice.warning ? 'warning' : undefined">
        {{ notice.text }}
        <button class="panel-button" data-variant="ghost" data-part="dismiss" :aria-label="t('Dismiss')" @click="notice = null">×</button>
        <a v-if="notice.file" :href="notice.file.url" :download="notice.file.name">{{ t('Download') }}</a>
        <button v-if="notice.stale" class="panel-button" data-part="reload" @click="reload(schema.resource)">{{ t('Reload') }}</button>
        <ul v-if="notice.lines?.length" data-part="lines">
          <li v-for="line in notice.lines" :key="line">{{ line }}</li>
        </ul>
      </div>

      <div v-if="errors" class="panel-notice" data-state="warning">
        <span v-for="(messages, key) in errors" :key="key">{{ key }}: {{ messages[0] }} </span>
      </div>

      <div data-part="scroll">
      <table class="panel-table" :style="{ minWidth, ...(ui.sticky.column ? leadStyle : {}) }" :aria-busy="slow || undefined"
        :data-sticky-column="ui.sticky.column || undefined" :data-lead="lead.length">
        <thead>
          <tr>
            <th v-if="bulkActions.length" style="width: 2.5rem">
              <Checkbox :aria-label="t('Select all rows')" :model-value="selectAllState" @update:model-value="toggleAll" />
            </th>
            <th v-if="keyShown" :style="{ width: keyWidth }">#<span data-part="resize" aria-hidden="true" @pointerdown.stop.prevent="resizeKey" @click.stop></span></th>
            <th v-for="column in columns" :key="column.key" :style="{ width: widthOf(column) }" :aria-sort="ariaSort(column.key)"
              :data-sortable="column.props?.sortable ? '' : undefined" :data-kind="column.component">
              <span data-part="heading">
                <button v-if="column.props?.sortable" type="button" data-part="sort" @click="toggleSort(column)">
                  <span data-part="label" :title="label(column)">{{ label(column) }}</span>
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" data-part="sort-icon">
                    <path v-if="ariaSort(column.key) !== 'descending'" d="M5 7l3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" />
                    <path v-if="ariaSort(column.key) !== 'ascending'" d="M5 9l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" />
                  </svg>
                </button>
                <span v-else data-part="label" :title="label(column)">{{ label(column) }}</span>
                <!-- `.stop`: opening the filter isn't sorting by the column. -->
                <span v-if="inline.has(column.key)" data-part="column-filter" @click.stop>
                  <Popover data-part="filter-trigger" :aria-label="t(isActive(inline.get(column.key)!) ? 'Filter by {column} (active)' : 'Filter by {column}', { column: label(inline.get(column.key)!) })"
                    :data-active="isActive(inline.get(column.key)!) || undefined" content-class="panel-filter-popover">
                    <template #trigger>
                      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 3h12l-4.5 5.5V13l-3 1.5V8.5z" fill="currentColor" /></svg>
                    </template>
                    <FilterControl :filter="inline.get(column.key)!" :options="options(inline.get(column.key)!)" :values="filters" :resource="schema.resource"
                      :id="`${id}-${inline.get(column.key)!.key}`"
                      @set="(param: string, value: string) => setFilter(inline.get(column.key)!, param, value)" />
                  </Popover>
                </span>
              </span>
              <span data-part="resize" aria-hidden="true" @pointerdown.stop.prevent="resize(column.key, $event)" @click.stop></span>
            </th>
            <th v-for="field in linkFields" :key="`link:${field.key}`" data-part="link-value"><span data-part="heading"><span data-part="label" :title="label(field)">{{ label(field) }}</span></span></th>
            <th v-if="actionsWidth" :style="{ width: actionsWidth }"></th>
          </tr>
        </thead>
        <tbody>
          <!-- A master's row is a control (a click or Enter selects it); any other row opens on click.
            A deleted row (the `trashed` filter) stays muted even when selected; its checkbox shows the selection. -->
          <tr v-for="(record, index) in rows" :key="keyed ? record.id : index"
            :data-state="record.trashed === true ? 'trashed' : keyed && (chosen === record.id || isSelected(record.id) || openId === record.id) ? 'selected' : undefined"
            :aria-selected="keyed && block.id ? chosen === record.id : undefined" :tabindex="keyed && !opensByButtons ? 0 : undefined"
            :data-opens="keyed && !opensByButtons ? 'click' : undefined"
            @click="keyed && !opensByButtons && (block.id ? choose(record.id) : openRow(record))"
            @keydown.enter.self="keyed && !opensByButtons && (block.id ? choose(record.id) : openRow(record))">
            <!-- `.stop`: picking or running an action isn't opening the row. -->
            <td v-if="bulkActions.length" @click.stop>
              <Checkbox :aria-label="t('Select {record}', { record: nameOf(record) })" :model-value="isSelected(record.id)" @update:model-value="toggle(record.id)" />
            </td>
            <td v-if="keyShown" :title="record.id"><ValueLink :link="keyLink(record)" :open="block.open">{{ record.id }}</ValueLink></td>
            <td v-for="column in columns" :key="column.key" :data-kind="column.component" :title="String(cell(column, record) ?? '')"
              :data-state="saved === cellOf(record, column) ? 'saved' : undefined">
              <CustomCell v-if="column.component.includes('/')" :name="column.component" :bind="column.props"
                :value="record.values[column.key]" :record="record" />
              <ValueLink v-else :link="record.links?.[column.key] ?? (column.key === table.key_column ? keyLink(record) : undefined)"
                :url="linkOf(record.urls, column.key)" :open="record.links?.[column.key] ? undefined : block.open">
                <span v-if="column.component === 'BadgeColumn'" data-part="badge" :data-value="record.values[column.key]">{{ cell(column, record) }}</span>
                <img v-else-if="column.component === 'ImageColumn' && keyed && record.values[column.key] != null" data-part="image" loading="lazy"
                  :src="fileUrl(schema.resource, record.id, column.key, record.version)" :alt="String(record.values[column.key])" />
                <template v-else>{{ cell(column, record) }}</template>
              </ValueLink>
              <CopyButton v-if="column.props?.copyable && record.values[column.key] != null" :text="String(cell(column, record))" />
              <component :is="part" v-for="(part, index) in cellParts" :key="index" :schema="schema" :column="column" :record="record" />
              <!-- `.stop`: editing a cell isn't opening the row. -->
              <span v-if="editField(column, record)" data-part="cell-edit" @click.stop>
                <Popover :aria-label="t('Change {field} of {record}', { field: String(column.props?.label ?? column.key), record: nameOf(record) })" content-class="panel-cell-popover"
                  :open="editing === cellOf(record, column)"
                  @update:open="(open: boolean) => (editing = open ? cellOf(record, column) : null)">
                  <template #trigger>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M11 2.5l2.5 2.5L5.5 13H3v-2.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
                    </svg>
                  </template>
                  <CellEdit :schema="schema" :id="record.id" :field="editField(column, record)!" @close="editing = null"
                    @saved="cellSaved(record, column)" />
                </Popover>
              </span>
            </td>
            <td v-for="field in linkFields" :key="`link:${field.key}`" data-part="link-value">{{ linkCell(field, record) }}</td>
            <!-- `_can` only hides what would fail; the server checks again. -->
            <td v-if="actionsWidth" data-part="row-actions" :data-icons="opensByButtons || undefined" @click.stop>
              <button v-if="block.id" class="panel-button" data-variant="ghost" :aria-label="t('Open {record}', { record: nameOf(record) })"
                @click="openRow(record)"><ButtonLabel icon="eye" :label="t('Open')" /></button>
              <template v-if="opensByButtons && !inMenu">
                <button v-if="viewable(record)" class="panel-button" data-variant="ghost"
                  @click="router.openRecord(schema, record.id, block.open?.view ?? block.open?.form)"><ButtonLabel icon="eye" :label="t('View {record}', { record: nameOf(record) })" show="icon" /></button>
                <button v-if="shows('edit') && record.can.update" class="panel-button" data-variant="ghost"
                  @click="router.openForm(schema, record.id, undefined, block.open?.form)"><ButtonLabel icon="pencil" :label="t('Edit {record}', { record: nameOf(record) })" show="icon" /></button>
                <ConfirmButton v-if="shows('delete') && record.can.delete" icon="trash-2" show="icon" :label="t('Delete {record}', { record: nameOf(record) })"
                  :question="t('Delete {record}?', { record: nameOf(record) })" @confirm="remove(record)" />
              </template>
              <!-- With an actions column, Detach joins the row's actions in their menu. -->
              <ActionButtons v-if="opensByButtons" :actions="actionsOf(record)" :subject="nameOf(record)" :menu="t('Actions')" :more="hasMenu(record)"
                @run="(action: ActionSchema) => runOnRecord(action, record)">
                <template #first>
                  <template v-if="inMenu">
                    <MenuItem v-if="viewable(record)" @select="router.openRecord(schema, record.id, block.open?.view ?? block.open?.form)"><Icon name="eye" /> {{ t('View') }}</MenuItem>
                    <MenuItem v-if="shows('edit') && record.can.update" @select="router.openForm(schema, record.id, undefined, block.open?.form)"><Icon name="pencil" /> {{ t('Edit') }}</MenuItem>
                    <MenuItem v-if="shows('delete') && record.can.delete" danger @select="deleting = record; confirmingDelete = true"><Icon name="trash-2" /> {{ t('Delete') }}</MenuItem>
                    <DropdownMenuSeparator v-if="actionsOf(record).length || linking" />
                  </template>
                </template>
                <template v-if="linking">
                  <DropdownMenuSeparator v-if="actionsOf(record).length" />
                  <MenuItem v-if="linkFields.length" @select="editLink(record)"><Icon name="pencil" /> {{ t('Edit link') }}</MenuItem>
                  <MenuItem danger @select="detach(record)"><Icon name="unlink" /> {{ t('Detach') }}</MenuItem>
                </template>
              </ActionButtons>
              <template v-else>
                <ActionButtons :actions="actionsOf(record)" :subject="nameOf(record)" @run="(action: ActionSchema) => runOnRecord(action, record)" />
                <button v-if="linking && linkFields.length" class="panel-button" data-variant="ghost" :aria-label="t('Edit link of {record}', { record: nameOf(record) })"
                  @click="editLink(record)"><ButtonLabel icon="pencil" :label="t('Edit link')" /></button>
                <button v-if="linking" class="panel-button" data-variant="ghost" :aria-label="t('Detach {record}', { record: nameOf(record) })"
                  @click="detach(record)"><ButtonLabel icon="unlink" :label="t('Detach')" /></button>
              </template>
            </td>
          </tr>
          <tr v-if="result && !rows.length" data-part="empty">
            <td :colspan="columns.length + linkFields.length + (keyShown ? 1 : 0) + (bulkActions.length ? 1 : 0) + (actionsWidth ? 1 : 0)">
              {{ search || chips.length ? t('No records match the search and filters.') : t('No records.') }}
              <button v-if="clearable" type="button" class="panel-button" data-variant="ghost" @click="clearAll">{{ t('Clear filters') }}</button>
            </td>
          </tr>
          <!-- The first load shows where its rows will be. -->
          <template v-if="!result && !errors && !waiting">
            <tr v-for="n in Math.min(perPage, 10)" :key="`skeleton-${n}`" data-part="skeleton" aria-hidden="true">
              <td v-if="bulkActions.length"></td><td v-if="keyShown"><span></span></td>
              <td v-for="column in columns" :key="column.key"><span></span></td><td v-for="field in linkFields" :key="`link:${field.key}`"></td><td v-if="actionsWidth"></td>
            </tr>
          </template>
        </tbody>
        <tfoot v-if="rows.length">
          <tr data-part="summary">
            <td v-if="bulkActions.length"></td>
            <td v-if="keyShown"></td>
            <td v-for="column in columns" :key="column.key" :data-kind="column.component"><template v-for="([key, name, text], i) in summary(column)" :key="key">{{ i ? ' · ' : '' }}<span v-if="name !== false" data-part="label">{{ `${name} ` }}</span>{{ text }}</template></td>
            <td v-for="field in linkFields" :key="`link:${field.key}`"></td>
            <td v-if="actionsWidth"></td>
          </tr>
        </tfoot>
      </table>
      <ConfirmButton v-if="inMenu" :open="confirmingDelete" :label="t('Delete')" :question="t('Delete {record}?', { record: deleting ? nameOf(deleting) : '' })"
        @update:open="(open: boolean) => (confirmingDelete = open)" @confirm="deleting && remove(deleting)" />
      </div>

      <p v-if="result" class="panel-actions panel-pager">
        <template v-if="paged">
          <button class="panel-button" data-variant="ghost" :disabled="result.meta.page <= 1" @click="page--">{{ t('‹ Prev') }}</button>
          <span>{{ t('Page {page} of {pages}', { page: result.meta.page, pages: result.meta.last_page }) }} · {{ rowsCount(result.meta) }}</span>
          <button class="panel-button" data-variant="ghost" :disabled="result.meta.page >= result.meta.last_page" @click="page++">{{ t('Next ›') }}</button>
        </template>
        <span v-else>{{ rowsCount(result.meta) }}</span>
        <Popover class="panel-button" data-variant="ghost" data-part="settings" content-class="panel-filter-popover panel-table-settings" side="top" align="end">
          <template #trigger>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M2 4.5h6M11 4.5h3M2 11.5h2M7 11.5h7" /><circle cx="9.5" cy="4.5" r="1.5" /><circle cx="5.5" cy="11.5" r="1.5" />
            </svg>
            <span class="panel-sr-only">{{ t('Table settings') }}</span>
          </template>
          <div v-if="toggleable.length" data-part="choice">
            <Checkbox :model-value="keptState('hidden')" :aria-label="`${t('Save')}: ${t('Columns')}`" :title="keptTitle('hidden')" @update:model-value="toggleKept('hidden')" />
            <Popover class="panel-button" data-variant="ghost" data-part="columns" content-class="panel-table-settings" side="right">
              <template #trigger>{{ t('Columns') }} <span aria-hidden="true">›</span></template>
              <label v-for="column in toggleable" :key="column.key">
                <Checkbox :model-value="!hidden.has(column.key)" @update:model-value="(shown: boolean | 'indeterminate') => toggleColumn(column.key, shown === true)" />
                {{ label(column) }}
              </label>
            </Popover>
          </div>
          <div data-part="choice">
            <Checkbox :model-value="keptState('density')" :aria-label="`${t('Save')}: ${t('Density')}`" :title="keptTitle('density')" @update:model-value="toggleKept('density')" />
            <span data-part="density" role="group" :aria-label="t('Density')">
              <button v-for="value in ['normal', 'compact']" :key="value" type="button" class="panel-button" data-variant="ghost"
                :aria-pressed="density === value" @click="density = value">{{ t(value === 'normal' ? 'Normal' : 'Compact') }}</button>
            </span>
          </div>
          <div v-if="paged" data-part="choice">
            <Checkbox :model-value="keptState('per_page')" :aria-label="`${t('Save')}: ${t('Rows per page')}`" :title="keptTitle('per_page')" @update:model-value="toggleKept('per_page')" />
            <PanelSelect :id="`${id}-per-page`" :aria-label="t('Rows per page')" :model-value="String(perPage)" :options="perPageOptions"
              @update:model-value="(value: string | null) => narrow(() => (perPage = Number(value)))" />
          </div>
          <label v-if="shownFilters.length" data-part="choice">
            <Checkbox :model-value="keptState('filters')" :title="keptTitle('filters')" @update:model-value="toggleKept('filters')" />
            {{ t('Remember filters') }}
          </label>
          <label data-part="choice">
            <Checkbox :model-value="keptState('widths')" :title="keptTitle('widths')" @update:model-value="toggleKept('widths')" />
            {{ t('Column widths') }}
          </label>
        </Popover>
      </p>
      <p v-if="linking" class="panel-actions" data-part="attach">
        <RelationshipSelect v-model="toAttach" :options-url="api.relationOptionsUrl(linking.resource, linking.record, linking.name)"
          :label="t('Attach {label}', { label: schema.label })" />
        <button class="panel-button" :disabled="toAttach === null" @click="attach">{{ t('Attach') }}</button>
      </p>
    </template>
  </div>
  <ActionDialog v-if="pending" :key="pending.title" :action="pending.action" :title="pending.title" :run="pending.run" :scope="{ resource: schema.resource }"
    :values="pending.values" @close="pending = null" />
</template>
