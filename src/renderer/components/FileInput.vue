<script setup vapor lang="ts">
// One file to upload, such as an import's. The model is the chosen `File` (or `null`); a form holding one
// is sent as multipart (api.ts). `accept` only narrows the browser's picker: the server checks the type.
// A browser never lets a page set a file input's value, so the control isn't bound to the model.
import { useId } from 'vue'
const model = defineModel<File | null>()
defineProps<{ label?: string; required?: boolean; accept?: string[]; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="file" :accept="accept?.join(',')" :required="required" :disabled="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @change="model = ($event.target as HTMLInputElement).files?.[0] ?? null" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
