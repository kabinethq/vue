import type { Protocol } from '@kabinet/api'

export type { ResourceSchema } from '@kabinet/api'
/** A value as the client holds it: what a record or a form gives, before the server checks it. */
export type JsonValue = number | string | boolean | Array<JsonValue> | { [key in string]: JsonValue } | null

type Intersection<U> = (U extends unknown ? (member: U) => void : never) extends (all: infer I) => void ? I : never
/** Every member of a union at once, each key optional: for code that reads whichever member it got without
 * narrowing it first (the renderer reads a field's props without knowing its component). */
export type AnyOf<U> = Partial<Intersection<U>>

// `default` differs by kind: a form field's value, a filter's value as the client sends it (`{ min: '5' }`).
type WithoutDefault<U> = U extends unknown ? Omit<U, 'default'> : never
type Field = Protocol.FormField | Protocol.Column | Protocol.Filter
/** Any field the renderer draws — a form field, a table column or a filter — seen through all their props. */
export type FieldSchema = { key: string; component: Field['component']; props?: AnyOf<WithoutDefault<Field['props']>> & { default?: JsonValue } }
