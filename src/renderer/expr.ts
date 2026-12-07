// Client-side expressions: a small JSON AST the server sends, never JavaScript.
// Server re-checks anything that matters; this is only for instant UI feedback.
import type { Protocol } from '@kabinet/api'

export type Expr = Protocol.Expr

type Values = Record<string, unknown>

/** JSON equality: `[1, 2]` equals `[1, 2]`, and `undefined` (a field never set) equals `null`. */
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export function evaluate(expr: Expr, values: Values): unknown {
  if ('field' in expr) return values[expr.field]
  if ('value' in expr) return expr.value
  const args = expr.args.map((arg) => evaluate(arg, values))
  const [a, b] = args
  switch (expr.op) {
    case 'eq': return same(a, b)
    case 'in': return Array.isArray(b) && b.some((item) => same(a, item))
    case 'filled': return a != null && a !== ''
    case 'not': return !a
    case 'and': return args.every(Boolean)
    case 'or': return args.some(Boolean)
  }
}

/** A static option that applies only for some values of other fields (or filters). */
export type DependentOption = { value: string; depends?: Record<string, string[]> }

/** The options that apply to `values`: one with `depends` needs each named value in its list, so a
 * blank parent shows none of them; one without `depends` always applies. */
export function applicable<T extends DependentOption>(options: T[], values: Values): T[] {
  return options.filter((option) =>
    Object.entries(option.depends ?? {}).every(([key, allowed]) => values[key] != null && allowed.includes(String(values[key]))),
  )
}

/** The fields `expr` reads. */
export function fieldsOf(expr: Expr): string[] {
  if ('field' in expr) return [expr.field]
  return 'args' in expr ? expr.args.flatMap(fieldsOf) : []
}
