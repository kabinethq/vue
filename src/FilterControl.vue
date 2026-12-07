<script setup vapor lang="ts">
// One table filter's control, the same in the toolbar and in a column header's popover. `values` are
// the table's filter values keyed by query parameter (`filter[price][min]`); blank means unset.
import type { FieldSchema } from './renderer/protocol'
import type { Option } from './api'
import PanelSelect from './PanelSelect.vue'

const props = defineProps<{ filter: FieldSchema; options: Option[]; values: { [param: string]: string }; id: string }>()
const emit = defineEmits<{ set: [param: string, value: string] }>()
const label = String(props.filter.props?.label ?? props.filter.key)
const param = `filter[${props.filter.key}]`
const yesNo: Option[] = [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]
</script>

<template>
  <!-- A blank filter is unset: "Any" is the select's `null`. -->
  <div v-if="filter.component === 'BooleanFilter' || filter.component === 'SelectFilter'" class="panel-field">
    <label data-part="label" :for="id">{{ label }}</label>
    <PanelSelect :id="id" :model-value="values[param] || null"
      :options="filter.component === 'BooleanFilter' ? yesNo : options" empty="Any"
      @update:model-value="(value?: string | null) => emit('set', param, value ?? '')" />
  </div>
  <fieldset v-else-if="filter.component === 'RangeFilter'" class="panel-field panel-range">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="number" placeholder="min" :aria-label="`${label} min`" :value="values[`${param}[min]`] ?? ''"
      @change="emit('set', `${param}[min]`, ($event.target as HTMLInputElement).value)" />
    <input data-part="control" type="number" placeholder="max" :aria-label="`${label} max`" :value="values[`${param}[max]`] ?? ''"
      @change="emit('set', `${param}[max]`, ($event.target as HTMLInputElement).value)" />
  </fieldset>
</template>
