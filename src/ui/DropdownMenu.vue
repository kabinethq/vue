<script setup vapor lang="ts">
// A button that opens a list of choices, in the panel's look (Reka `DropdownMenu`); the choices are `MenuItem`s in
// the default slot. The component's attributes go to the button; the `trigger` slot is its content.
import { useAttrs } from 'vue'
import { DropdownMenuContent, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ align?: 'start' | 'center' | 'end' }>(), { align: 'end' })
const attrs = useAttrs()
</script>

<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger v-bind="attrs"><slot name="trigger" /></DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent class="panel-popup" :align="align" :side-offset="4">
        <slot />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
