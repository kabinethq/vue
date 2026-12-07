// The panel's own text, translated. English is built in: the English text is its own key (`t('Save')`), and a
// missing translation falls back to it. Other languages come as plugins (`KabinetPlugin.messages`, such as
// `@kabinet/locale-uk`). `{name}` is a parameter; a plural is an entry per plural category
// (`one`, `few`, `many`, `other`…), picked by `count`.
import { shallowRef } from 'vue'

export type Plural = { [category in Intl.LDMLPluralRule]?: string }
export type Messages = { [english: string]: string | Plural }

const catalogs: { [locale: string]: Messages } = {
  en: { '{count} rows': { one: '{count} row', other: '{count} rows' } },
}

/** The panel's language: the backend's (bootstrap `locale`), else the app's (`createPanel`'s `locale`), else the browser's. */
export const locale = shallowRef(typeof navigator === 'undefined' ? 'en' : navigator.language)

export function setLocale(next: string | undefined) {
  if (!next) return
  locale.value = next
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

/** Adds to or overrides a language's text, such as an app's own or a language the panel doesn't ship. */
export function addMessages(messages: { [locale: string]: Messages }) {
  for (const [name, entries] of Object.entries(messages)) catalogs[name] = { ...catalogs[name], ...entries }
}

const catalog = () => catalogs[locale.value] ?? catalogs[locale.value.split('-')[0]!]

export function t(text: string, params: { [name: string]: string | number } = {}): string {
  const entry = catalog()?.[text] ?? catalogs.en![text] ?? text
  const chosen = typeof entry === 'string' ? entry : entry[new Intl.PluralRules(locale.value).select(Number(params.count))] ?? entry.other ?? text
  return chosen.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? String(params[name]) : all))
}
