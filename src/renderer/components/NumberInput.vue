<script setup vapor lang="ts">
const model = defineModel<number | null>()
defineProps<{ label?: string; min?: number; readonly?: boolean; error?: string }>()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="number" :value="model ?? ''" :min="min" :readonly="readonly"
      :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).valueAsNumber" />
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
