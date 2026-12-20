<script setup vapor lang="ts">
// A moment: UTC in the protocol, its wall time in the picker, in the field's zone, the panel's, or the user's own.
import { useId } from 'vue'
import { fromLocalInput, limitDay, toLocalInput, zoneHint } from '../../display'
import DayPicker from '../../ui/DayPicker.vue'

const model = defineModel<string | null>()
// `min_date`, `max_date`: a day, `today`, or another field's value (`Field` puts it in), as days in the field's zone.
const props = defineProps<{
  label?: string; readonly?: boolean; error?: string; helper_text?: string; timezone?: string
  min_date?: unknown; max_date?: unknown; disabled_weekdays?: number[]
}>()
const id = useId()
const hint = zoneHint(props.timezone)
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}<small v-if="hint" data-part="hint"> ({{ hint }})</small></label>
    <DayPicker time :id="id" :model-value="model ? toLocalInput(model, timezone) : null" :readonly="readonly" :invalid="!!error"
      :min="limitDay(min_date, timezone)" :max="limitDay(max_date, timezone)" :weekdays="disabled_weekdays" :describedby="helper_text ? `${id}-help` : undefined"
      @update:model-value="(local?: string | null) => (model = local ? fromLocalInput(local, timezone) : null)" />
    <small v-if="helper_text" :id="`${id}-help`" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
