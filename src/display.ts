import type { Option } from './api'

export const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

// Dates arrive as ISO 8601: a moment in UTC (`…T10:15:30Z`, any fraction) is shown in the user's time zone;
// a day (`YYYY-MM-DD`) has no time zone, so it is read and shown in UTC to stay the same day everywhere.
const momentFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const moment = (iso: string) => momentFormat.format(new Date(iso))
export const day = (iso: string) => dayFormat.format(new Date(iso))

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const units: [Intl.RelativeTimeFormatUnit, number][] =
  [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]]
/** A moment relative to now, in its largest whole unit: "5 minutes ago", "yesterday", "now". */
export function ago(iso: string, now = Date.now()) {
  const seconds = (new Date(iso).getTime() - now) / 1000
  const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? units[units.length - 1]!
  return relativeFormat.format(Math.trunc(seconds / size), unit)
}

/** A table column's or a view entry's value as shown: `NumberColumn` and `NumberEntry` alike. A badge
 * shows its option's label. */
export function display(component: string, value: unknown, options: Option[] = []) {
  const kind = component.replace(/(Column|Entry)$/, '')
  if (kind === 'Boolean') return value ? '✓' : '—'
  if (kind === 'Number' && typeof value === 'number') return number.format(value)
  if (kind === 'Badge') return options.find((o) => o.value === value)?.label ?? value
  return value
}
