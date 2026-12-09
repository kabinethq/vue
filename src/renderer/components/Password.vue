<script setup vapor lang="ts">
// A new password or another secret: the server never sends the stored one, and blank (null) keeps it.
// `multiline`: a textarea, for a secret with line breaks (a PEM key); it can't mask what is typed.
import { useId } from 'vue'
const model = defineModel<string | null>()
defineProps<{
  label?: string; required?: boolean; readonly?: boolean; error?: string; helper_text?: string; minLength?: number; multiline?: boolean
}>()
const helper = useId()
const set = (event: Event) => { model.value = (event.target as HTMLInputElement | HTMLTextAreaElement).value || null }
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <textarea v-if="multiline" data-part="control" rows="4" autocomplete="off" spellcheck="false" :value="model ?? ''"
      :required="required" :minlength="minLength" :readonly="readonly" :aria-describedby="helper_text ? helper : undefined"
      :aria-invalid="error ? true : undefined" @input="set"></textarea>
    <input v-else data-part="control" type="password" autocomplete="new-password" :value="model ?? ''" :required="required"
      :minlength="minLength" :readonly="readonly" :aria-describedby="helper_text ? helper : undefined"
      :aria-invalid="error ? true : undefined" @input="set" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
