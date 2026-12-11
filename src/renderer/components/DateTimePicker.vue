<script setup vapor lang="ts">
// A moment: UTC in the protocol, its wall time in the picker, in the field's zone, the panel's, or the user's own.
import { useId } from 'vue'
import { fromLocalInput, toLocalInput, zoneHint } from '../../display'
import DayPicker from '../../ui/DayPicker.vue'

const model = defineModel<string | null>()
const props = defineProps<{ label?: string; readonly?: boolean; error?: string; helper_text?: string; timezone?: string }>()
const id = useId()
const hint = zoneHint(props.timezone)
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}<small v-if="hint" data-part="hint"> ({{ hint }})</small></label>
    <DayPicker time :id="id" :model-value="model ? toLocalInput(model, timezone) : null" :readonly="readonly" :invalid="!!error"
      :describedby="helper_text ? `${id}-help` : undefined"
      @update:model-value="(local?: string | null) => (model = local ? fromLocalInput(local, timezone) : null)" />
    <small v-if="helper_text" :id="`${id}-help`" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
