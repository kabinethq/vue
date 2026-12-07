<script setup vapor lang="ts">
// Markdown source as plain text (35): no preview, the server stores what is typed. Props as TextInput's.
import { t } from '../../i18n'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string }>()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <textarea data-part="control" :value="model ?? ''" :required="required" :maxlength="maxLength" :readonly="readonly"
      :aria-invalid="error ? true : undefined" spellcheck="false"
      @input="model = ($event.target as HTMLTextAreaElement).value"></textarea>
    <small data-part="hint">{{ t('Markdown') }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
