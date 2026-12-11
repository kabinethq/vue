<script setup vapor lang="ts">
// One table filter's control, the same in the toolbar and in a column header's popover. `values` are
// the table's filter values keyed by query parameter (`filter[price][min]`); blank means unset.
import { t } from './i18n'
import type { FieldSchema } from './renderer/protocol'
import type { Option } from './api'
import PanelSelect from './PanelSelect.vue'
import { addDays, dayOf, fromLocalInput } from './display'

const props = defineProps<{ filter: FieldSchema; options: Option[]; values: { [param: string]: string }; id: string }>()
const emit = defineEmits<{ set: [param: string, value: string] }>()
const label = String(props.filter.props?.label ?? props.filter.key)
const param = `filter[${props.filter.key}]`
const yesNo = (): Option[] => [{ value: 'true', label: t('Yes') }, { value: 'false', label: t('No') }]

// A date range picks days, both shown inclusive; the query takes `from` (inclusive) and `before` (exclusive),
// and with `time` the moments those days begin for the user.
const time = props.filter.props?.time === true
const zone = props.filter.props?.timezone as string | undefined
const bound = (day: string) => (time ? fromLocalInput(`${day}T00:00`, zone) : day)
const shownDay = (value: string | undefined) => (value ? (time ? dayOf(value, zone) : value) : '')
const from = () => shownDay(props.values[`${param}[from]`])
const to = () => {
  const before = shownDay(props.values[`${param}[before]`])
  return before && addDays(before, -1)
}
const setFrom = (day: string) => emit('set', `${param}[from]`, day && bound(day))
const setTo = (day: string) => emit('set', `${param}[before]`, day && bound(addDays(day, 1)))

/** Ranges a click sets, as [from, to] days in the user's calendar. */
const presets = (): [string, string, string][] => {
  const today = dayOf(new Date().toISOString(), zone)
  const month = `${today.slice(0, 8)}01`
  const lastMonthEnd = addDays(month, -1)
  return [
    [t('Today'), today, today],
    [t('Yesterday'), addDays(today, -1), addDays(today, -1)],
    [t('Last 7 days'), addDays(today, -6), today],
    [t('This month'), month, today],
    [t('Last month'), `${lastMonthEnd.slice(0, 8)}01`, lastMonthEnd],
  ]
}
/** The presets as one select beside the days: the one they match, or "Any", which clears them. */
const periods = () => presets().map(([label, start, end]) => ({ value: `${start}/${end}`, label }))
const period = () => `${from()}/${to()}`
const pick = (value?: string | null) => {
  const [start = '', end = ''] = value ? value.split('/') : []
  setFrom(start)
  setTo(end)
}
</script>

<template>
  <!-- A blank filter is unset: "Any" is the select's `null`. -->
  <div v-if="filter.component === 'BooleanFilter' || filter.component === 'SelectFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <PanelSelect :id="id" :model-value="values[param] || null"
      :options="filter.component === 'BooleanFilter' ? yesNo() : options" :empty="filter.props?.required ? undefined : t('Any')"
      @update:model-value="(value?: string | null) => emit('set', param, value ?? '')" />
  </div>
  <!-- Free text applies on Enter or leaving the field: each keystroke would query a large list. -->
  <div v-else-if="filter.component === 'TextFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <input :id="id" data-part="control" type="search" :value="values[param] ?? ''"
      @change="emit('set', param, ($event.target as HTMLInputElement).value.trim())" />
  </div>
  <fieldset v-else-if="filter.component === 'RangeFilter'" class="panel-field panel-range">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="number" :step="filter.props?.decimal ? 'any' : 1" :placeholder="t('min')" :aria-label="t('{label} min', { label })" :value="values[`${param}[min]`] ?? ''"
      @change="emit('set', `${param}[min]`, ($event.target as HTMLInputElement).value)" />
    <input data-part="control" type="number" :step="filter.props?.decimal ? 'any' : 1" :placeholder="t('max')" :aria-label="t('{label} max', { label })" :value="values[`${param}[max]`] ?? ''"
      @change="emit('set', `${param}[max]`, ($event.target as HTMLInputElement).value)" />
  </fieldset>
  <fieldset v-else-if="filter.component === 'DateRangeFilter'" class="panel-field panel-range">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="date" :aria-label="t('{label} from', { label })" :value="from()"
      @change="setFrom(($event.target as HTMLInputElement).value)" />
    <input data-part="control" type="date" :aria-label="t('{label} to', { label })" :value="to()"
      @change="setTo(($event.target as HTMLInputElement).value)" />
    <PanelSelect data-part="presets" :model-value="periods().some((p) => p.value === period()) ? period() : null" :options="periods()"
      :empty="t('Any')" :aria-label="t('{label} period', { label })" @update:model-value="pick" />
  </fieldset>
</template>
