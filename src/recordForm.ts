// What a record's form sends and how it asks the server about its fields: the full form (RecordEditor) and a
// cell's few fields (CellEdit) alike.
import { onScopeDispose, watch } from 'vue'
import type { FieldSchema } from './renderer/protocol'
import type { useForm } from './renderer/useForm'
import { fieldsOf, type Expr } from './renderer/expr'
import { api, type Key, type Record, type Upload, type Values } from './api'
import type { PickedFile } from './filePicker'

type Form = ReturnType<typeof useForm>

const isFile = (component: string) => component === 'FileUpload' || component === 'ImageUpload'

/** The values to send for `fields`. A hidden field is sent as `null`: the server stores `null` for it too
 * (README §2); a hidden many-to-many one (`multiple`) isn't sent. A file field goes only once changed, as `{ upload }`, a picked file as `{ url }` (1.23), or `null` (32): left out, the record keeps its
 * file. A read-only one isn't sent: the server ignores it, or stores the sync's `value`. */
export function recordInput(fields: FieldSchema[], form: Form, record: Record | null) {
  const values: { [key: string]: unknown } = {}
  for (const field of fields) {
    const value = form.values[field.key]
    if (form.states[field.key]?.readonly || (record && field.props?.editable === 'create')) continue
    // Links (`multiple`) are no column: a hidden field leaves them as they are, rather than storing `null`.
    if (field.props?.multiple === true) {
      if (form.visible(field)) values[field.key] = value ?? []
    } else if (!isFile(field.component)) values[field.key] = form.visible(field) ? value ?? null : null
    else if (form.visible(field) && value !== undefined && value !== record?.values[field.key]) {
      values[field.key] = value === null ? null : 'url' in (value as object) ? { url: (value as PickedFile).url } : { upload: (value as Upload).upload }
    }
  }
  return values
}

/** Asks the server for the state of `fields` with `sync_on` (33) whenever a field they name changes, and applies
 * it to `form`. One request for the form: a record's sends what changed, a new one's everything. A change meanwhile
 * aborts it, so a stale answer is never applied; a failed one leaves the form as it is (save checks anyway). */
export function useFormSync(resource: string, id: Key | null, fields: FieldSchema[], form: Form, input: () => Values, saved: Values | null) {
  const syncOn = new Set(fields.flatMap((field) => (field.props?.sync_on as string[] | undefined) ?? []))
  if (!syncOn.size) return
  let syncing: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  async function sync() {
    const values = saved
      ? Object.fromEntries(Object.entries(input()).filter(([key, value]) => value !== (saved[key] ?? null)))
      : input()
    syncing = new AbortController()
    const signal = syncing.signal
    try {
      const states = await api.formSync(resource, id, values, signal)
      if (signal.aborted) return
      for (const key of Object.keys(form.states)) delete form.states[key]
      for (const [key, state] of Object.entries(states)) {
        form.states[key] = state
        if (state.value !== undefined) form.values[key] = state.value
      }
    } catch {
      // aborted, or sync failed: keep the form as is
    }
  }

  void sync()
  watch(() => [...syncOn].map((key) => form.values[key]), () => {
    syncing?.abort()
    clearTimeout(timer)
    timer = setTimeout(sync, 250)
  })
  onScopeDispose(() => {
    syncing?.abort()
    clearTimeout(timer)
  })
}

/** The fields a field's form reads: `depends_on`, `sync_on`, `visible_when` and its options' `depends`. */
function reads(field: FieldSchema): string[] {
  const options = Array.isArray(field.props?.options) ? (field.props.options as { depends?: object }[]) : []
  return [
    ...((field.props?.depends_on as string[] | undefined) ?? []),
    ...((field.props?.sync_on as string[] | undefined) ?? []),
    ...(field.props?.visible_when ? fieldsOf(field.props.visible_when as Expr) : []),
    ...options.flatMap((option) => Object.keys(option.depends ?? {})),
  ]
}

/** The field `key` and every field that reads it, directly or through another: a change to it can show, hide,
 * require or clear those, so they are edited with it. In the form's order. */
export function withDependents(fields: FieldSchema[], key: string) {
  const keys = new Set([key])
  for (let grew = true; grew;) {
    grew = false
    for (const field of fields) {
      if (!keys.has(field.key) && reads(field).some((read) => keys.has(read))) {
        keys.add(field.key)
        grew = true
      }
    }
  }
  return fields.filter((field) => keys.has(field.key))
}
