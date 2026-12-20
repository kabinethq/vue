<script setup vapor lang="ts">
// Markdown source as plain text (35): no preview, the server stores what is typed. Props as TextInput's.
import { useId } from 'vue'
import { t } from '../../i18n'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string; helper_text?: string; show_count?: boolean }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <textarea data-part="control" :value="model ?? ''" :required="required" :maxlength="maxLength" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined" spellcheck="false"
      @input="model = ($event.target as HTMLTextAreaElement).value"></textarea>
    <small data-part="hint">{{ t('Markdown') }}</small>
    <small v-if="show_count" data-part="count">{{ [...(model ?? '')].length }}{{ maxLength ? ` / ${maxLength}` : '' }}</small>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
