<script setup vapor lang="ts">
import { useId } from 'vue'
const model = defineModel<number | null>()
defineProps<{ label?: string; min?: number; max?: number; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="number" :value="model ?? ''" :min="min" :max="max" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).valueAsNumber" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
