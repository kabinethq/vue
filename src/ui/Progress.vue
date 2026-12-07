<script setup vapor lang="ts">
// A bar of `value` out of `max` in the panel's look (Reka `Progress`). Attributes (`aria-label`…) go to the track.
import { computed, useAttrs } from 'vue'
import { ProgressIndicator, ProgressRoot } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ value: number; max: number }>()
const attrs = useAttrs()
const share = computed(() => (props.max > 0 ? Math.min(1, Math.max(0, props.value / props.max)) : 0))
</script>

<template>
  <ProgressRoot class="panel-progress" data-part="track" v-bind="attrs" :model-value="Math.min(value, max)" :max="max || 1">
    <ProgressIndicator data-part="bar" :style="{ width: `${share * 100}%` }" />
  </ProgressRoot>
</template>
