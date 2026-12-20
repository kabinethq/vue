<script setup vapor lang="ts">
// A button that opens a popup, in the panel's look (Reka `Popover`). The component's attributes go to the button
// (`class`, `aria-label`, `data-*`); the `trigger` slot is its content, the default slot the popup's.
import { useAttrs, watch } from 'vue'
import { dialogs } from '../dialogs'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ contentClass?: string; side?: 'top' | 'right' | 'bottom' | 'left'; align?: 'start' | 'center' | 'end' }>(),
  { side: 'bottom', align: 'start' })
/** Open or closed; a parent may close it (`v-model:open`), else it keeps its own. */
const open = defineModel<boolean>('open', { default: false })
const attrs = useAttrs()
// A dialog the panel holds (`openDialog`) outlives its opener, so the popover it came from steps aside.
watch(() => dialogs.length, (count, before) => count > before && (open.value = false))
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger v-bind="attrs"><slot name="trigger" /></PopoverTrigger>
    <PopoverPortal>
      <PopoverContent :class="['panel-popup', contentClass]" :side="side" :align="align" :side-offset="4" :collision-padding="8">
        <slot />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
