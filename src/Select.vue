<script setup vapor lang="ts">
// One of a fixed list of options, such as an enum's. The server sends the list in the schema.
// A field that isn't required can be cleared back to `null`.
import { useId } from 'vue'
import type { Option } from './api'
import PanelSelect from './PanelSelect.vue'

const model = defineModel<string | null>()
defineProps<{ label?: string; required?: boolean; options: Option[]; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const id = useId()
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}</label>
    <PanelSelect :id="id" v-model="model" :options="options" :empty="required ? undefined : '—'" :disabled="readonly"
      :invalid="!!error" :described-by="helper_text ? helper : undefined" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
