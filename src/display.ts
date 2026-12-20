import { shallowRef } from 'vue'
import type { Option, Record } from './api'
import { locale } from './i18n'

// Formats follow the panel's language (`locale`), made once per language and options.
const numberFormats = new Map<string, Intl.NumberFormat>()
export const number = {
  format(value: number) {
    if (!numberFormats.has(locale.value)) numberFormats.set(locale.value, new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }))
    return numberFormats.get(locale.value)!.format(value)
  },
}

// Dates arrive as ISO 8601: a moment in UTC (`…T10:15:30Z`, any fraction) is shown in a time zone (`zone`):
// the field's `timezone`, else the panel's (`setPanelZone`), else the user's own. A day (`YYYY-MM-DD`) has no
// time zone, so it is read and shown in UTC to stay the same day everywhere.
// Reactive: whatever was shown before the bootstrap arrived is shown again in the panel's zone.
const panelZone = shallowRef<string>()
/** The bootstrap's `timezone`: every moment is shown and entered in it, unless its field names another. */
export const setPanelZone = (zone?: string) => { panelZone.value = zone }
const userZone = new Intl.DateTimeFormat().resolvedOptions().timeZone
/** The zone a moment is shown in; `undefined` for the user's own. */
const zoneOf = (zone?: string) => {
  const z = zone ?? panelZone.value
  return z === userZone ? undefined : z
}

const formats = new Map<string, Intl.DateTimeFormat>()
const format = (key: string, options: Intl.DateTimeFormatOptions, language = locale.value) => {
  const id = `${language} ${key}`
  if (!formats.has(id)) formats.set(id, new Intl.DateTimeFormat(language, options))
  return formats.get(id)!
}
/** A moment in full; in a zone other than the user's, it says which (`GMT+2`), so nobody misreads the hour. */
export const moment = (iso: string, zone?: string) => {
  const z = zoneOf(zone)
  return format(`moment ${z}`, { dateStyle: 'medium', timeStyle: 'short', ...(z && { timeZone: z }) }).format(new Date(iso))
    + (z ? ` ${zoneName(new Date(iso), z)}` : '')
}
const zoneName = (d: Date, zone: string) =>
  format(`name ${zone}`, { timeZone: zone, timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? zone
/** A day without its year, for a chart's axis. */
export const day = (iso: string) => format('day', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
/** A day in full, for a value. */
export const date = (iso: string) => format('date', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso))

const pad = (n: number) => String(n).padStart(2, '0')
/** A moment's wall time in `zone` (the user's own if none), as `YYYY-MM-DDTHH:MM:SS`. */
function wall(d: Date, zone?: string) {
  const z = zoneOf(zone)
  if (!z) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  const parts = format(`wall ${z}`, { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }, 'en-US')
    .formatToParts(d)
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`
}
const asUtc = (wallTime: string) => Date.parse(`${wallTime.length === 16 ? `${wallTime}:00` : wallTime}Z`)
/** A moment as a `datetime-local` input takes it: the wall time in `zone`, to the minute. */
export const toLocalInput = (iso: string, zone?: string) => wall(new Date(iso), zone).slice(0, 16)
/** A `datetime-local` input's wall time in `zone` (or a day's midnight, `YYYY-MM-DDT00:00`) as the moment it is, in UTC. */
export function fromLocalInput(local: string, zone?: string) {
  let time: number
  if (!zoneOf(zone)) time = new Date(local).getTime()
  else {
    // The zone's offset at a guess, then again at the result: right across a DST change too.
    const guess = asUtc(local)
    const offset = (t: number) => asUtc(wall(new Date(t), zone)) - t
    time = guess - offset(guess - offset(guess))
  }
  return new Date(time).toISOString().replace(/\.000Z$/, 'Z')
}
/** The day a moment falls on in `zone`. */
export const dayOf = (iso: string, zone?: string) => wall(new Date(iso), zone).slice(0, 10)
/** A date field's limit (`min_date`, `max_date`) as a day in `zone`: a day as is, `today` or another field's moment
 * as the day it is there; `undefined` for none, such as another field that holds no date. */
export const limitDay = (limit: unknown, zone?: string) => {
  if (limit === 'today') return dayOf(new Date().toISOString(), zone)
  if (typeof limit !== 'string') return undefined
  return limit.includes('T') ? dayOf(limit, zone) : limit
}
/** The zone's short name (`GMT+2`) when it isn't the user's own, for an input's hint; otherwise `undefined`. */
export const zoneHint = (zone?: string) => {
  const z = zoneOf(zone)
  return z && zoneName(new Date(), z)
}
/** `day` moved by `days`, calendar-wise. */
export const addDays = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const units: [Intl.RelativeTimeFormatUnit, number][] =
  [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]]
/** A moment relative to now, in its largest whole unit: "5 minutes ago", "yesterday", "now". */
export function ago(iso: string, now = Date.now()) {
  const seconds = (new Date(iso).getTime() - now) / 1000
  const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? units[units.length - 1]!
  return new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(Math.trunc(seconds / size), unit)
}

/** A table column's or a view entry's value as shown: `NumberColumn` and `NumberEntry` alike. A badge
 * shows its option's label; a date, a day (`YYYY-MM-DD`) as is or a moment in `zone` (see `moment`). */
export function display(component: string, value: unknown, options: Option[] = [], zone?: string) {
  const kind = component.replace(/(Column|Entry)$/, '')
  if (kind === 'Boolean') return value ? '✓' : '—'
  if (kind === 'Number' && typeof value === 'number') return number.format(value)
  if (kind === 'Date' && typeof value === 'string') return value.includes('T') ? moment(value, zone) : date(value)
  if (kind === 'Badge') return options.find((o) => o.value === value)?.label ?? value
  // A to-many relation's titles, such as a supplier's `products.name`.
  if (Array.isArray(value)) return value.length ? new Intl.ListFormat(locale.value, { style: 'short', type: 'unit' }).format(value.map(String)) : '—'
  return value
}

const followed = (url: string | undefined) => url !== undefined && /^(https?:\/\/|mailto:|tel:|viber:|\/(?!\/))/i.test(url)

/** A value's links from the server (`urls`): its own and those after it, the ones the panel follows: web, mail, phone,
 * Viber or this site. The server checks them too; a client never follows `javascript:` or another site's `//host`. */
export function linkOf(urls: NonNullable<Record['urls']> | undefined, key: string) {
  const link = urls?.[key]
  if (!link) return undefined
  const links = (link.links ?? []).filter((item) => followed(item.url))
  const url = followed(link.url) ? link.url : undefined
  return url || links.length ? { url, new_tab: link.new_tab, links } : undefined
}

/** The Monday of `day`'s week (`YYYY-MM-DD`), weeks running Monday to Sunday. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
