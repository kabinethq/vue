import { computed, reactive, watch } from 'vue'
import type { FieldSchema } from './protocol'
import type { FieldState, Option } from '../api'
import { applicable, evaluate, type Expr } from './expr'

/** Headless form state. Standard and custom UIs both build on this. `editing`: the form is of a saved record,
 * so a `create_only` field is read-only. */
export function useForm(fields: FieldSchema[], initial: Record<string, unknown> = {}, editing = false) {
  const values = reactive<Record<string, unknown>>({ ...initial })
  const errors = reactive<Record<string, string>>({})
  /** What the server's form sync (33) last said about its fields; empty without one. */
  const states = reactive<Record<string, FieldState>>({})

  const value = (key: string) => values[key]
  // A copy as it was: rows of a repeater change in place, so comparing with `initial` itself would miss them.
  const saved: Record<string, unknown> = JSON.parse(JSON.stringify(initial))
  // A cleared input says '' where the record said null: the same "nothing".
  const same = (a: unknown, b: unknown) => JSON.stringify(a === '' ? null : a ?? null) === JSON.stringify(b === '' ? null : b ?? null)
  /** The field differs from where the form started: not saved yet. */
  const changed = (key: string) => !same(values[key], saved[key])
  const dirty = computed(() => fields.some((field) => changed(field.key)))

  /** Without `visible_when` a field is always shown. A hidden field isn't the user's input: callers don't send it. */
  const visible = (field: FieldSchema) => {
    const expr = field.props?.visible_when as Expr | undefined
    return !expr || !!evaluate(expr, values)
  }
  // `readonly` is what a 1.0–1.1 server says for `editable: false`.
  const readonly = (field: FieldSchema) => field.props?.editable === false || field.props?.readonly === true
    || states[field.key]?.readonly === true || (editing && field.props?.editable === 'create')
  const required = (field: FieldSchema) => field.props?.required === true || states[field.key]?.required === true
  const parents = (field: FieldSchema) => (field.props?.depends_on as string[] | undefined) ?? []
  /** The values of the fields this one depends on, for its server options (`depends[...]`). */
  const depends = (field: FieldSchema) => Object.fromEntries(parents(field).map((key) => [key, value(key)]))
  /** Static options that apply to the current values. */
  const options = (field: FieldSchema) => applicable<Option>(field.props?.options ?? [], values)

  // A parent changed: a child with static options drops a value that no longer applies. Clearing it is
  // itself a change, so its own children follow down the chain. Server options are checked by their
  // component, which alone knows them (RelationshipSelect).
  for (const field of fields) {
    if (!parents(field).length || !Array.isArray(field.props?.options)) continue
    watch(() => parents(field).map(value), () => {
      const current = values[field.key]
      if (current != null && !options(field).some((option) => option.value === String(current))) values[field.key] = null
    })
  }

  // A field's error is about the value it was given: once that changes, the error no longer holds (nor its parts').
  for (const field of fields) {
    watch(() => values[field.key], () => {
      for (const key of Object.keys(errors)) if (key === field.key || key.startsWith(`${field.key}.`)) delete errors[key]
    }, { deep: true })
  }

  /** A 422's errors onto the form, the first message per key: a field's own and its parts' (`contacts.0.name`).
   * Returns the messages no field owns, such as a missing selection. */
  function fail(invalid: Record<string, string[]>) {
    for (const key of Object.keys(errors)) delete errors[key]
    const owner = (key: string) => fields.find((field) => key === field.key || key.startsWith(`${field.key}.`))
    for (const [key, messages] of Object.entries(invalid)) if (owner(key)) errors[key] = messages[0]!
    return Object.entries(invalid).filter(([key]) => !owner(key)).map(([, messages]) => messages[0]!)
  }

  return { values, errors, states, dirty, changed, value, visible, readonly, required, depends, options, fail }
}
