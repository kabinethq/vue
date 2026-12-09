<script setup vapor lang="ts">
// A moment: UTC in the protocol, its wall time in the input, in the field's zone, the panel's, or the user's own.
import { useId } from 'vue'
import { fromLocalInput, toLocalInput, zoneHint } from '../../display'

const model = defineModel<string | null>()
const props = defineProps<{ label?: string; readonly?: boolean; error?: string; helper_text?: string; timezone?: string }>()
const helper = useId()
const hint = zoneHint(props.timezone)
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}<small v-if="hint" data-part="hint"> ({{ hint }})</small></span>
    <input data-part="control" type="datetime-local" :value="model ? toLocalInput(model, timezone) : ''" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="(e) => { const local = (e.target as HTMLInputElement).value; model = local ? fromLocalInput(local, timezone) : null }" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
