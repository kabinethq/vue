<script setup vapor lang="ts">
// An icon from the registry by name (`registerIcons`); an unknown name draws nothing.
import { computed } from 'vue'
import { findIcon, iconMarkup } from './icons'

const props = defineProps<{ name: string }>()
const icon = computed(() => findIcon(props.name))
const box = computed(() => `0 0 ${icon.value?.width ?? icon.value?.size ?? 24} ${icon.value?.height ?? icon.value?.size ?? 24}`)
</script>

<template>
  <svg v-if="icon" data-part="icon" :viewBox="box" width="1em" height="1em" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    v-html="iconMarkup(icon.node)"></svg>
</template>
