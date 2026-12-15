// The panel's few routes, on the History API (no router library for a handful of URL shapes):
//
//   /pages/{page}                    a custom page
//   /resources/{r}                   a resource's index page
//   /resources/{r}/create            a form as its own page (`open.form: page`, or "Open as page")
//   /resources/{r}/{id}/edit
//   /resources/{r}/{id}              a record's view page (a resource with an infolist)
//   /resources/{r}/{id}/{page}       a record page of its own (`pages.record`), opened by an action; always a page
//   ?form={r}[&record={id}]          a modal / drawer form over whatever page is open
//   ?view={r}&record={id}            a modal / drawer view page
//   &as=modal|drawer                 how that dialog shows when not as its resource's `open`
//   &fill[{key}]={value}             a create form's starting values (a relation manager's parent)
//   &via[resource|record|relation]   the relation manager a create form makes its record in
//   ?select[{block}]={key}           the row selected in a page's master table (master-detail)
//   ?page&per_page&sort&search&filter[…]   the index table's list state (a resource's own index page only)
//
// The open form lives in the URL, so a reload reopens it and Back closes it.
//
// A `Router` is one screen's place: its URL, title, unsaved forms and named tables. The panel has one; a plugin
// may keep several (page tabs), each screen under its own (`useRouter`). Only the one shown (`shown`) is in the
// address bar; every history entry names its router, so Back to another one's entry shows that one.
import { computed, inject, markRaw, reactive, shallowReactive, shallowRef, type InjectionKey } from 'vue'
import { viaQuery, type FormMode, type Key, type PanelSchema, type Values, type Via } from './api'

/** A create (`id: null`) or edit form of a resource; `fill` seeds a create form's fields, `via` names the relation
 * it creates in. With `view`,
 * the record's view page instead of its form, or (`page`) one of its `pages.record`. `mode`: how it shows, when
 * not as its resource's `open.form`. */
export type FormTarget = { resource: string; id: Key | null; fill?: Fill; via?: Via; view?: boolean; page?: string; mode?: FormMode }
export type Fill = { [key: string]: string }
export type Route = {
  path: string
  page?: string
  resource?: string
  /** Set when the path itself is a form page. */
  form?: FormTarget
  /** A form open over the page, from `?form=`. */
  overlay?: FormTarget
  /** Selected rows of the page's master tables, by block id. */
  select: { [block: string]: Key }
}
export type GoOptions = { replace?: boolean; overlay?: boolean; draft?: Values }
/** What a history entry holds besides its URL. `overlay`: we opened its dialog (Back closes it). `draft`: a form's
 * unsaved values, for the form that mounts next (it takes them once). */
type Entry = { overlay?: boolean; draft?: Values }

function parse(url: string): Route {
  const { pathname, searchParams: query } = new URL(url, location.origin)
  const [kind, name, id, edit] = pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const route: Route = { path: pathname, select: {} }
  if (kind === 'pages') route.page = name
  if (kind === 'resources' && name) {
    route.resource = name
    if (id === 'create') route.form = { resource: name, id: null }
    else if (id !== undefined && edit === 'edit') route.form = { resource: name, id }
    else if (id !== undefined && edit === undefined) route.form = { resource: name, id, view: true }
    else if (id !== undefined) route.form = { resource: name, id, view: true, page: edit }
  }
  const fill: Fill = {}
  for (const [param, value] of query) {
    const key = /^fill\[(.+)\]$/.exec(param)?.[1]
    if (key) fill[key] = value
    const block = /^select\[(.+)\]$/.exec(param)?.[1]
    if (block) route.select[block] = value
  }
  const [viaResource, viaRecord, viaRelation] = ['resource', 'record', 'relation'].map((part) => query.get(`via[${part}]`))
  const via = viaResource && viaRecord && viaRelation ? { resource: viaResource, record: viaRecord, relation: viaRelation } : undefined
  const overlay = query.get('form')
  const viewed = query.get('view')
  const as = query.get('as')
  const mode = as === 'modal' || as === 'drawer' ? as : undefined
  if (overlay) route.overlay = { resource: overlay, id: query.get('record'), fill, via, mode }
  else if (viewed) route.overlay = { resource: viewed, id: query.get('record'), view: true, mode }
  else if (route.form) Object.assign(route.form, { fill, via })
  return route
}

// The panel's pages may sit under a path of the host (`/admin`): routes and `url`s leave it out, the address bar has it.
let basePath = ''
const address = () => {
  const path = location.pathname
  const inside = path === basePath || path.startsWith(`${basePath}/`)
  return (inside ? path.slice(basePath.length) || '/' : path) + location.search
}
/** A panel URL as the address bar shows it, for links. */
export const href = (url: string) => (url.startsWith('/') ? basePath + url : url)
const pathOf = (url: string) => new URL(url, location.origin).pathname
const isListParam = (param: string) => ['page', 'per_page', 'sort', 'search'].includes(param) || param.startsWith('filter[')
const fillQuery = (fill: Fill = {}, via?: Via) =>
  new URLSearchParams([...Object.entries(fill).map(([key, value]) => [`fill[${key}]`, value]), ...(via ? viaQuery(via) : [])])

export const resourcePath = (resource: string) => `/resources/${encodeURIComponent(resource)}`
/** A form as its own page; `fill` and `via` ride along, so "Open as page" keeps them. */
export function formPath({ resource, id, fill, via, view, page }: FormTarget) {
  if (view) return `${resourcePath(resource)}/${encodeURIComponent(id!)}${page ? `/${encodeURIComponent(page)}` : ''}`
  const path = `${resourcePath(resource)}/${id === null ? 'create' : `${encodeURIComponent(id)}/edit`}`
  const query = fillQuery(fill, via).toString()
  return query ? `${path}?${query}` : path
}

/** Every router by id, for Back to an entry of one that isn't shown. */
const routers = new Map<string, Router>()

export class Router {
  readonly id: string
  /** Path and query. */
  url: string
  entry: Entry
  readonly route = shallowRef<Route>({ path: '/', select: {} })
  /** Whether the address bar shows this one. */
  readonly shown = computed(() => current.value === this)
  /** The screen's names, by whoever is mounted on it (`usePageTitle`); the latest wins. */
  readonly titles = shallowReactive<{ value: string }[]>([])
  readonly title = computed(() => [...this.titles].reverse().find((title) => title.value)?.value ?? '')
  /** What each named table on the screen selects, for the metrics linked to it (30). */
  readonly tables = reactive<{ [block: string]: string }>({})
  /** A plugin's: where links go instead of this screen (a pinned tab opens them in new tabs). */
  elsewhere?: (url: string, options: GoOptions) => Promise<boolean>
  private readonly unsaved = new Set<() => boolean>()

  constructor(url: string, entry: Entry = {}, id = Math.random().toString(36).slice(2, 10)) {
    markRaw(this)
    this.id = id
    this.url = url
    this.entry = entry
    this.route.value = parse(url)
    routers.set(id, this)
  }

  /** Forgets it: a closed tab. */
  dispose() {
    routers.delete(this.id)
  }

  /** Asks before leaving a form with unsaved changes; returns the function that stops asking for it. */
  holdChanges(changed: () => boolean) {
    this.unsaved.add(changed)
    return () => this.unsaved.delete(changed)
  }

  /** Unsaved changes: a form's, or a dialog's that was put away with its values (a hidden tab). */
  changed() {
    return [...this.unsaved].some((isChanged) => isChanged()) || this.entry.draft !== undefined
  }

  /** `draft`: a dialog's unsaved form values, for the form page it opens ("Open as page"). They ride in the
   * history entry, not the URL (long text, uploads), and the page's form takes them once (`takeDraft`): taking
   * them along is not leaving them, so it doesn't ask. Says whether it went. */
  async go(url: string, options: GoOptions = {}): Promise<boolean> {
    if (this.elsewhere && !options.replace && pathOf(url) !== this.route.value.path) return this.elsewhere(url, options)
    if (!options.draft && !(await this.mayLeave())) return false
    this.navigate(url, options)
    return true
  }

  /** The values a form was opened with, once: a save remounts the form, which must start from the record. */
  takeDraft(): Values | undefined {
    const { draft } = this.entry
    if (draft) this.write({ ...this.entry, draft: undefined }, true)
    return draft
  }

  /** The index table's list state as the URL holds it. */
  listQuery() {
    return new URLSearchParams([...this.query()].filter(([param]) => isListParam(param)))
  }

  /** Puts the index table's list state in the URL, so a reload, a shared link and coming back keep it. It replaces
   * the entry: paging and typing aren't steps for Back. */
  setListQuery(list: URLSearchParams) {
    const query = new URLSearchParams([...this.query()].filter(([param]) => !isListParam(param)))
    for (const [param, value] of list) query.set(param, value)
    const url = this.withQuery(query)
    if (url !== this.url) this.navigate(url, { replace: true, overlay: this.entry.overlay })
  }

  /** Selects a row of master table `block` (`null` clears it): in the URL, so a reload keeps it and Back
   * undoes it. `below` are the tables chained under it: their selections were rows of the old master row. */
  selectRow(block: string, key: Key | null, below: string[]) {
    const query = this.pageQuery()
    for (const name of [block, ...below]) query.delete(`select[${name}]`)
    if (key !== null) query.set(`select[${block}]`, key)
    return this.go(this.withQuery(query))
  }

  /** `mode`: how it shows, over the resource's `open.form` (a table's own, or the view's it's edited from). */
  openForm(schema: PanelSchema, id: Key | null, fill?: Fill, mode?: FormMode, via?: Via) {
    return this.open(schema, { resource: schema.resource, id, fill, via, mode })
  }

  /** Opens a record: its view page, if the resource has one, else its form. */
  openRecord(schema: PanelSchema, id: Key, mode?: FormMode) {
    return this.open(schema, { resource: schema.resource, id, view: schema.infolist !== undefined, mode })
  }

  /** Opens a record where its table or a link says (`opens`): `view`, `edit` or a record page's name, the first two
   * as `open` says, else as the resource wants. */
  openAt(schema: PanelSchema, id: Key, opens: string, open?: { form?: FormMode; view?: FormMode }) {
    if (opens === 'edit') return this.openForm(schema, id, undefined, open?.form)
    if (opens === 'view') return this.openRecord(schema, id, open?.view ?? open?.form)
    return this.go(formPath({ resource: schema.resource, id, view: true, page: opens }))
  }

  /** A created record's form becomes its edit form, in place: Back shouldn't lead to a second create. */
  showCreated(target: FormTarget) {
    const { overlay } = this.route.value
    if (overlay) this.navigate(this.overlayUrl({ ...target, mode: overlay.mode }), { replace: true, overlay: this.entry.overlay })
    else this.navigate(formPath(target), { replace: true })
  }

  /** "Open as page": the dialog's form goes on to `url`, a page of its own, with its values (`draft`); maybe in
   * another tab. The page takes the dialog's history entry, so Back leads to what was under the dialog, and the
   * dialog is gone here too, without asking: its values went along. Says whether it went. */
  async openAsPage(url: string, draft?: Values) {
    const went = this.elsewhere ? await this.elsewhere(url, { replace: true, draft }) : await this.go(url, { replace: true, draft })
    if (went && this.route.value.overlay) this.navigate(this.withQuery(this.pageQuery()), { replace: true })
    return went
  }

  /** Closes a dialog form. If we opened it, that's Back; a reloaded one has no entry to go back to. */
  async closeOverlay() {
    if (!(await this.mayLeave())) return
    if (this.entry.overlay && this.shown.value) {
      asked = true
      history.back()
    } else this.navigate(this.withQuery(this.pageQuery()), { replace: true })
  }

  /** History's state for this router's entry. */
  state() {
    return { router: this.id, ...this.entry }
  }

  /** Back or Forward brought one of this router's entries. */
  restore(url: string, entry: Entry) {
    this.url = url
    this.entry = entry
    this.route.value = parse(url)
  }

  private navigate(url: string, { replace = false, overlay = false, draft }: GoOptions) {
    this.url = url
    this.route.value = parse(url)
    this.write({ overlay, draft }, replace)
  }

  private write(entry: Entry, replace: boolean) {
    this.entry = entry
    if (!this.shown.value) return
    history[replace ? 'replaceState' : 'pushState'](this.state(), '', href(this.url))
    remember()
  }

  private async mayLeave() {
    return !this.changed() || (await askToLeave())
  }

  private query() {
    return new URL(this.url, location.origin).searchParams
  }

  /** The page's own state (its selections, its index table's list), kept while a dialog opens and closes over it. */
  private pageQuery() {
    return new URLSearchParams([...this.query()].filter(([param]) => param.startsWith('select[') || isListParam(param)))
  }

  // Brackets stay literal (`?select[categories]=2`): the URL is meant to be read, and `[]` are valid in a query.
  private withQuery(query: URLSearchParams) {
    const path = this.route.value.path
    return query.size ? `${path}?${query.toString().replace(/%5B/g, '[').replace(/%5D/g, ']')}` : path
  }

  private overlayUrl({ resource, id, fill, via, view, mode }: FormTarget) {
    const query = this.pageQuery()
    query.set(view ? 'view' : 'form', resource)
    if (id !== null) query.set('record', id)
    if (mode) query.set('as', mode)
    for (const [param, value] of fillQuery(fill, via)) query.set(param, value)
    return this.withQuery(query)
  }

  /** Opens a form or view page as `target.mode`, else the way its resource wants: a page of its own, or a
   * dialog over this one. The URL names the mode only when it isn't the resource's. */
  private open(schema: PanelSchema, target: FormTarget) {
    const mode = target.mode ?? ownMode(schema, target.view)
    if (mode === 'page') return this.go(formPath(target))
    return this.go(this.overlayUrl({ ...target, mode: mode === dialogMode(schema, target.view) ? undefined : mode }), { overlay: true })
  }
}

/** How the resource opens its view page (`view`) or its form. */
const ownMode = (schema: PanelSchema, view?: boolean): FormMode => (view && schema.open.view) || schema.open.form
/** The dialog a resource's view page or form shows in, when opened as one without a mode in the URL. */
export const dialogMode = (schema: PanelSchema, view?: boolean) => (ownMode(schema, view) === 'drawer' ? 'drawer' : 'modal')

/** The router in the address bar; the panel's own, until a plugin shows another. */
const current = shallowRef<Router>(new Router(address(), history.state ?? {}, history.state?.router))
/** The router the address bar shows: the header (search, menu) acts on it. */
export const shownRouter = computed(() => current.value)

/** Puts `router` in the address bar: a new entry, or (`replace`) instead of the current one. */
export function show(router: Router, { replace = false } = {}) {
  // The entry under this one is another tab's, not the page under its dialog: closing the dialog can't be Back.
  router.entry = { ...router.entry, overlay: false }
  current.value = router
  history[replace ? 'replaceState' : 'pushState'](router.state(), '', href(router.url))
  remember()
}

export const RouterKey: InjectionKey<Router> = Symbol('router')
/** The router of the screen a component is on; outside any screen (the header), the one shown. */
export const useRouter = () => inject(RouterKey, null) ?? current.value

/** The question "leave without saving?" while it is asked: App shows it in the panel's own dialog. */
export const leaving = shallowRef<{ answer: (leave: boolean) => void } | null>(null)
/** Asks "leave without saving?"; resolves to the answer. */
export const askToLeave = () => new Promise<boolean>((resolve) => {
  leaving.value = { answer: (leave) => {
    leaving.value = null
    resolve(leave)
  } }
})

// The tab closing or reloading: the browser asks, in its own words.
addEventListener('beforeunload', (event) => {
  if ([...routers.values()].some((router) => router.changed())) event.preventDefault()
})

/** Where we are, to come back to when Back is cancelled. */
let here = { url: address(), state: history.state as unknown }
const remember = () => (here = { url: address(), state: history.state })
/** Set when we go back ourselves, after asking. */
let asked = false

// Back can't be cancelled: it comes back to where it was, as a new entry, and asks; a yes goes back again. An
// entry of another router shows that one: its screen is still there, nothing is left, so nothing to ask.
addEventListener('popstate', () => {
  const state = (history.state ?? {}) as Entry & { router?: string }
  const router = routers.get(state.router!) ?? current.value
  if (!asked && router === current.value && router.changed()) {
    history.pushState(here.state, '', href(here.url))
    return void askToLeave().then((yes) => {
      if (!yes) return
      asked = true
      history.back()
    })
  }
  asked = false
  router.restore(address(), { overlay: state.overlay, draft: state.draft })
  current.value = router
  if (state.router !== router.id) history.replaceState(router.state(), '')
  remember()
})

/** Where a dialog's form puts a reader of its current values, for "Open as page"; unset without changes. */
export type Draft = { values?: () => Values | undefined }
export const DraftKey: InjectionKey<Draft> = Symbol('draft')

/** Puts the panel's pages under `path` (`/admin`): the router reads the address again without it. */
export function setBasePath(path: string) {
  basePath = path.replace(/\/+$/, '')
  current.value.restore(address(), current.value.entry)
  remember()
}
