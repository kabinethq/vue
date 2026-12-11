<script setup vapor lang="ts">
// A day (`YYYY-MM-DD`): the protocol's format as is, with no time zone to shift it.
import { useId } from 'vue'
import DayPicker from '../../ui/DayPicker.vue'
const model = defineModel<string | null>()
defineProps<{ label?: string; readonly?: boolean; error?: string; helper_text?: string }>()
const id = useId()
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}</label>
    <DayPicker v-model="model" :id="id" :readonly="readonly" :invalid="!!error" :describedby="helper_text ? `${id}-help` : undefined" />
    <small v-if="helper_text" :id="`${id}-help`" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
