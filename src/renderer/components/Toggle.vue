<script setup vapor lang="ts">
import { useId } from 'vue'
import Switch from '../../ui/Switch.vue'

const model = defineModel<boolean>()
defineProps<{ label?: string; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const id = useId()
</script>

<template>
  <div class="panel-field panel-toggle" :data-state="error ? 'invalid' : undefined">
    <Switch :id="id" v-model="model" :disabled="readonly" :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined" />
    <label data-part="label" :for="id">{{ label }}</label>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
