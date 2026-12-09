<script setup vapor lang="ts">
// A new password: the server never sends the stored one, and blank (null) keeps it.
import { useId } from 'vue'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="password" autocomplete="new-password" :value="model ?? ''" :required="required"
      :readonly="readonly" :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).value || null" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
