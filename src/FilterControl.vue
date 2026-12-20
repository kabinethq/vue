<script setup vapor lang="ts">
// One table filter's control, the same in the toolbar and in a column header's popover. `values` are
// the table's filter values keyed by query parameter (`filter[price][min]`); blank means unset.
import { t } from './i18n'
import type { FieldSchema } from './renderer/protocol'
import type { Option } from './api'
import PanelSelect from './PanelSelect.vue'
import RangePicker from './ui/RangePicker.vue'
import DayPicker from './ui/DayPicker.vue'
import { addDays, dayOf, fromLocalInput, mondayOf } from './display'
import { useComponent } from './renderer/panel'

const props = defineProps<{ filter: FieldSchema; options: Option[]; values: { [param: string]: string }; id: string; resource: string }>()
const emit = defineEmits<{ set: [param: string, value: string] }>()
const label = String(props.filter.props?.label ?? props.filter.key)
const param = `filter[${props.filter.key}]`
// A plugin's own filter control (`->component('vendor/Query')`): it edits the filter's one text value. One this
// bundle doesn't have falls back to a text box, so the value can still be set.
const builtins = ['BooleanFilter', 'SelectFilter', 'TextFilter', 'RangeFilter', 'DateRangeFilter', 'DateFilter']
const builtin = builtins.includes(props.filter.component)
const custom = builtin ? undefined : useComponent(props.filter.component)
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
/** One day; with `week` the day picks its week, sent as that Monday. */
const setDay = (day?: string | null) => emit('set', param, day ? (props.filter.props?.week ? mondayOf(day) : day) : '')
const change = (start: string, end: string) => {
  setFrom(start)
  setTo(end)
}
</script>

<template>
  <div v-if="custom" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <component :is="custom" v-bind="filter.props ?? {}" :id="id" :label="label" :resource="resource"
      :model-value="values[param] ?? ''" @update:model-value="(value?: string | null) => emit('set', param, value ?? '')" />
  </div>
  <!-- A blank filter is unset: "Any" is the select's `null`. -->
  <div v-else-if="filter.component === 'BooleanFilter' || filter.component === 'SelectFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <PanelSelect :id="id" :model-value="values[param] || null"
      :options="filter.component === 'BooleanFilter' ? yesNo() : options" :empty="filter.props?.required ? undefined : t('Any')"
      @update:model-value="(value?: string | null) => emit('set', param, value ?? '')" />
  </div>
  <!-- Free text applies on Enter or leaving the field: each keystroke would query a large list. -->
  <div v-else-if="filter.component === 'TextFilter' || !builtin" class="panel-field">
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
  <div v-else-if="filter.component === 'DateRangeFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <RangePicker :id="id" :label="label" :from="from()" :to="to()" :presets="presets()" @change="change" />
  </div>
  <div v-else-if="filter.component === 'DateFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <DayPicker :id="id" :week="filter.props?.week" :model-value="values[param] || null" @update:model-value="setDay" />
  </div>
</template>
