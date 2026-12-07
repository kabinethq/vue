<script setup vapor lang="ts">
// A dialog in the panel's look (Reka `Dialog`). It is open while mounted: show it with `v-if`. Any close request
// (Escape, the overlay, the slot's `close`) emits `close`; the parent unmounts it, and Reka's focus scope then puts
// focus back where it was. Attributes (`data-part`…) go to the dialog box.
import { useAttrs } from 'vue'
import { DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'

defineOptions({ inheritAttrs: false })
defineProps<{ title: string; description?: string; variant?: 'modal' | 'drawer' | 'palette' }>()
const emit = defineEmits<{ close: [] }>()
const attrs = useAttrs()
const close = () => emit('close')
</script>

<template>
  <DialogRoot :open="true" @update:open="(open: boolean) => open || close()">
    <DialogPortal>
      <DialogOverlay class="panel-overlay" />
      <!-- Without a description there is none: an explicit `undefined` tells Reka so (else it warns). -->
      <DialogContent class="panel-card panel-dialog" :data-variant="variant"
        v-bind="description ? attrs : { ...attrs, 'aria-describedby': undefined }">
        <header data-part="header">
          <DialogTitle>{{ title }}</DialogTitle>
          <slot name="header" />
        </header>
        <DialogDescription v-if="description">{{ description }}</DialogDescription>
        <slot :close="close" />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
