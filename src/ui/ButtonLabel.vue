<script setup vapor lang="ts">
// What a button shows: its icon, its label or both (`buttonShow`, or the button's own `show`). Icon-only, the label
// stays for screen readers and as the tooltip.
import { computed } from 'vue'
import Icon from '../Icon.vue'
import { buttonShow, type ButtonShow } from '../buttons'

const props = defineProps<{ label: string; icon?: string; show?: ButtonShow }>()
const show = computed(() => (props.icon ? props.show ?? buttonShow.value : 'label'))
</script>

<template>
  <span v-if="show === 'icon'" data-part="icon-only" :title="label"><Icon :name="icon!" /><span class="panel-sr-only">{{ label }}</span></span>
  <template v-else><Icon v-if="show === 'both'" :name="icon!" /><span>{{ label }}</span></template>
</template>
