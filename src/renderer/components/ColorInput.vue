<script setup vapor lang="ts">
// The browser's own colour picker; it can't show "no colour", so an empty value shows black until one is picked.
import { useId } from 'vue'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <span class="panel-color">
      <input data-part="control" type="color" :value="model ?? '#000000'" :disabled="readonly"
        :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
        @input="model = ($event.target as HTMLInputElement).value" />
      <code data-part="value">{{ model ?? '—' }}</code>
    </span>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
