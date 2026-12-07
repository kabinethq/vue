<script setup vapor lang="ts">
// One choice of a `DropdownMenu`: `select` fires on a click or Enter, and the menu closes. `danger`: a destructive one.
import { DropdownMenuItem } from 'reka-ui'

defineProps<{ danger?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ select: [] }>()
</script>

<template>
  <DropdownMenuItem data-part="option" :data-variant="danger ? 'danger' : undefined" :disabled="disabled" @select="emit('select')"><slot /></DropdownMenuItem>
</template>
