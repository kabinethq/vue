<script setup vapor lang="ts">
import { useId } from 'vue'
const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; minLength?: number; maxLength?: number; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
</script>

<template>
  <label class="panel-field" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" :value="model ?? ''" :required="required" :minlength="minLength" :maxlength="maxLength" :readonly="readonly"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"
      @input="model = ($event.target as HTMLInputElement).value" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </label>
</template>
