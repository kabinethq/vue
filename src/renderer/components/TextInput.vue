<script setup vapor lang="ts">
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string }>()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" :value="model ?? ''" :required="required" :maxlength="maxLength" :readonly="readonly"
      :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).value" />
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
