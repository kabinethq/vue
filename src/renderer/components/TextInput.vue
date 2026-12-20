<script setup vapor lang="ts">
// `rows`: a textarea of that many lines, its line breaks kept.
import { useId } from 'vue'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; minLength?: number; maxLength?: number; rows?: number; readonly?: boolean; error?: string; helper_text?: string; show_count?: boolean }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <textarea v-if="rows" data-part="control" :rows="rows" :value="model ?? ''" :required="required" :minlength="minLength" :maxlength="maxLength" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLTextAreaElement).value" />
    <input v-else data-part="control" :value="model ?? ''" :required="required" :minlength="minLength" :maxlength="maxLength" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).value" />
    <small v-if="show_count" data-part="count">{{ [...(model ?? '')].length }}{{ maxLength ? ` / ${maxLength}` : '' }}</small>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
