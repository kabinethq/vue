<script setup vapor lang="ts">
// "Leave without saving?" in the panel's own alert dialog, not the browser's `confirm()`: the router asks
// (`leaving`), this answers. Escape, the overlay and Stay all keep the changes.
import { t } from './i18n'
import {
  AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal,
  AlertDialogRoot, AlertDialogTitle,
} from 'reka-ui'

const props = defineProps<{ answer: (leave: boolean) => void }>()
</script>

<template>
  <AlertDialogRoot :open="true" @update:open="(open) => open || props.answer(false)">
    <AlertDialogPortal>
      <AlertDialogOverlay class="panel-overlay" data-variant="alert" />
      <AlertDialogContent class="panel-card panel-dialog" data-variant="alert">
        <AlertDialogTitle>{{ t('Unsaved changes') }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t('You have unsaved changes. Leave without saving them?') }}</AlertDialogDescription>
        <p class="panel-actions">
          <!-- Not `AlertDialogAction`: it closes the dialog first, and closing answers "stay". -->
          <button type="button" class="panel-button" data-variant="danger" @click="props.answer(true)">{{ t('Leave') }}</button>
          <AlertDialogCancel class="panel-button" data-variant="ghost">{{ t('Stay') }}</AlertDialogCancel>
        </p>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
