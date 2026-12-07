<script setup vapor lang="ts">
// Plain text kept as typed, in a monospace font. `language` is only a hint, for a theme or a plugin to highlight by.
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string; language?: string }>()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <textarea data-part="control" :data-language="language" :value="model ?? ''" :required="required" :maxlength="maxLength"
      :readonly="readonly" :aria-invalid="error ? true : undefined" spellcheck="false" autocapitalize="off" autocomplete="off"
      @input="model = ($event.target as HTMLTextAreaElement).value"></textarea>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
