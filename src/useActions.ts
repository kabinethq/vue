import { computed, inject, nextTick, onUnmounted, ref, shallowRef, watch, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import { t } from './i18n'
import { api, Stale, type ActionSchema, type Effect, type Invalid, type Key, type Record, type Values } from './api'
import { usePanelEvents } from './events'
import { dismiss, toast } from './toast'
import { RegistryKey } from './renderer/panel'
import { formPath, resourcePath, useRouter, type Router } from './router'

/** An outcome: a line of text, the run's failures one per line, and the file it made, if any. `stale`: the record
 * changed under the action, the notice offers a reload. */
export type Notice = { text: string; warning: boolean; lines?: string[]; file?: { name: string; url: string }; stale?: boolean }

/** A `modal` effect's dialog, one for the whole panel (App shows it). */
export const modal = shallowRef<{ title: string; component: string; props: object } | null>(null)
/** An outcome whose component is gone with the record it closed (a record action's `deleted`): App shows it. */
/** Says in short what just happened: a toast that takes the last such one's place. */
export const flash = (text: string) => toast(text, { id: 'flash' })

/** The record page's notice: the form remounts after an action reloads the record, its `actions` block with it,
 * and the outcome must outlive that to be read. */
export const RecordNoticeKey: InjectionKey<ShallowRef<Notice | null>> = Symbol('record-notice')

/** The record actions this user may run on the record now, as its `can.actions` says; a server that doesn't say
 * offers them all while the record may be changed. Hiding only spares a refusal: the server checks again. Each is
 * worded as the record says (`can.labels`). */
export function allowedActions(record: Record, actions: ActionSchema[]) {
  const allowed = 'actions' in record.can ? record.can.actions : undefined
  const labels = 'labels' in record.can ? record.can.labels : undefined
  const shown = allowed ? actions.filter((action) => allowed.includes(action.name)) : record.can.update ? actions : []
  return labels ? shown.map((action) => labels[action.name] ? { ...action, label: labels[action.name]! } : action) : shown
}

/** Running actions from a table or an `actions` block: the one waiting in ActionDialog, and the last outcome. */
export function useActions(notice = shallowRef<Notice | null>(null)) {
  const pending = shallowRef<{ action: ActionSchema; title: string; run: (values: Values) => Promise<void>; values?: Values } | null>(null)
  const registry = inject(RegistryKey, {})
  const events = usePanelEvents()
  const router = useRouter()

  /** Asks first when the action has a form or a question; otherwise runs it right away. `values`: what the form
   * starts from instead of its fields' defaults, such as a link's own values being edited. */
  function start(action: ActionSchema, title: string, run: (values: Values) => Promise<void>, values?: Values) {
    // From the dialog, a stale record closes it and lands in the notice with its Reload: the form can't fix it.
    if (action.form?.length || action.confirm) pending.value = { action, title, values, run: (values) => run(values).catch((error) => {
      if (!(error instanceof Stale)) throw error
      fail(error)
    }) }
    else run({}).catch(fail)
  }

  /** `start` for a record action on record `id`: one whose form depends on the record (`for_record`) reads it first. */
  function startOn(action: ActionSchema, resource: string, id: Key, title: string, run: (values: Values) => Promise<void>) {
    if (!action.for_record) return start(action, title, run)
    api.recordActionForm(resource, id, action.name).then((form) => start({ ...action, form }, title, run)).catch(fail)
  }

  /** Does what the action's answer asks for (README §1), then says `done` unless the effect says something itself.
   * `record`: the record a record action ran on, which `deleted` closes if it is open. */
  async function settle(effect: Effect | undefined, done: string, record?: { resource: string; id: Key }) {
    notice.value = { text: effect?.type === 'message' ? effect.message : done, warning: false }
    dismiss('flash')
    switch (effect?.type) {
      case 'open':
        if (effect.page) return router.go(formPath({ resource: effect.resource, id: effect.record, view: true, page: effect.page }))
        return router.openRecord(await api.schema(effect.resource), effect.record)
      case 'download':
        return download(effect.url, effect.name)
      case 'event':
        return events.emit(effect.name, effect.payload)
      case 'modal':
        if (registry[effect.component]) modal.value = effect
        else console.warn(`Action effect: component "${effect.component}" is not registered`)
        return
      case 'url':
        // The server checks it too; a client never follows `javascript:` or another site's `//host`.
        if (!/^(https?:\/\/|\/(?!\/))/i.test(effect.url)) return console.warn(`Action effect: "${effect.url}" is not an http(s) or same-site address`)
        if (effect.new_tab) window.open(effect.url, '_blank', 'noopener')
        else window.location.assign(effect.url)
        return
      case 'deleted':
        // Closing the record unmounts this notice with it: the panel says it instead.
        if (record && closeRecord(router, record.resource, record.id)) {
          notice.value = null
          flash(t('Deleted.'))
        }
        else notice.value = { text: t('Deleted.'), warning: false }
    }
  }

  function fail(error: unknown) {
    const errors = (error as Invalid).errors
    const text = errors ? Object.values(errors).map((messages) => messages[0]).join(' ') : String((error as Error).message)
    notice.value = { text, warning: true, stale: error instanceof Stale }
  }

  /** Rereads the resource everywhere (the page's record, its tables), dropping the stale notice. */
  function reload(resource: string) {
    notice.value = null
    api.touch(resource)
  }

  return { pending, notice, start, startOn, settle, fail, reload }
}

/** A same-origin link with `download` saves the file without leaving the page. */
function download(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}

/** Closes the record's form or view page, a dialog or a page of its own, if it is open; says whether it was. */
function closeRecord(router: Router, resource: string, id: Key) {
  const { overlay, form } = router.route.value
  if (overlay?.resource === resource && overlay.id === id) router.closeOverlay()
  else if (form?.resource === resource && form.id === id) router.go(resourcePath(resource))
  else return false
  return true
}

/** A row of actions that keeps one line: those that don't fit, from the end, go to its `⋯` menu. The row's CSS
 * clips (`overflow: clip`), so it can be measured; its room is the parent's, as the row follows its buttons. */
export function useFitting(row: Ref<HTMLElement | null>, actions: () => ActionSchema[]) {
  const fitting = ref(Infinity)
  const fitted = computed(() =>
    actions().map((action, i) => (i < fitting.value ? action : { ...action, display: { ...action.display, menu: true as const } })))
  async function refit() {
    const el = row.value
    if (!el) return
    fitting.value = Infinity
    await nextTick()
    while (el.scrollWidth > el.clientWidth && fitting.value > 0) {
      fitting.value = Math.min(fitting.value, actions().length) - 1
      await nextTick()
    }
  }
  const resized = new ResizeObserver(() => void refit())
  watch(row, (el, old) => {
    if (old?.parentElement) resized.unobserve(old.parentElement)
    if (el?.parentElement) resized.observe(el.parentElement)
  })
  onUnmounted(() => resized.disconnect())
  return fitted
}
