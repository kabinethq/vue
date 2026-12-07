<script setup vapor lang="ts">
// An on / off switch in the panel's look (Reka `Switch`). Attributes (`id`, `aria-label`, `aria-invalid`…) go to it.
import { useAttrs } from 'vue'
import { SwitchRoot, SwitchThumb } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const model = defineModel<boolean>()
defineProps<{ disabled?: boolean }>()
const attrs = useAttrs()
</script>

<template>
  <SwitchRoot class="panel-switch" v-bind="attrs" :model-value="model ?? false" :disabled="disabled"
    @update:model-value="(value) => (model = value)">
    <SwitchThumb data-part="thumb" />
  </SwitchRoot>
</template>
