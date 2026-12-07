<script setup vapor lang="ts">
// A new password: the server never sends the stored one, and blank (null) keeps it.
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; readonly?: boolean; error?: string }>()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="password" autocomplete="new-password" :value="model ?? ''" :required="required"
      :readonly="readonly" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).value || null" />
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
