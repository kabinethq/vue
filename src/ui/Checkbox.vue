<script setup vapor lang="ts">
// A checkbox in the panel's look (Reka `Checkbox`); `indeterminate` shows a dash (some of a list chosen).
// Attributes (`aria-label`, `id`…) go to the box.
import { useAttrs } from 'vue'
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const model = defineModel<boolean | 'indeterminate'>()
const attrs = useAttrs()
</script>

<template>
  <CheckboxRoot class="panel-checkbox" v-bind="attrs" :model-value="model ?? false" @update:model-value="(value) => (model = value)">
    <CheckboxIndicator data-part="indicator">{{ model === 'indeterminate' ? '–' : '✓' }}</CheckboxIndicator>
  </CheckboxRoot>
</template>
