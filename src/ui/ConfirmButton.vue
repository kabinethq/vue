<script setup vapor lang="ts">
// A destructive button that asks first (Reka `AlertDialog`): `confirm` fires only on the dialog's own
// button. It may open inside a form's dialog, so its layer sits above that one.
import ButtonLabel from './ButtonLabel.vue'
import { t } from '../i18n'
import {
  AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal,
  AlertDialogRoot, AlertDialogTitle, AlertDialogTrigger,
} from 'reka-ui'

defineProps<{ label: string; question: string; icon?: string; disabled?: boolean }>()
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <AlertDialogRoot>
    <AlertDialogTrigger class="panel-button" data-variant="danger" :disabled="disabled"><ButtonLabel :icon="icon" :label="label" /></AlertDialogTrigger>
    <AlertDialogPortal>
      <AlertDialogOverlay class="panel-overlay" data-variant="alert" />
      <AlertDialogContent class="panel-card panel-dialog" data-variant="alert">
        <AlertDialogTitle>{{ label }}</AlertDialogTitle>
        <AlertDialogDescription>{{ question }}</AlertDialogDescription>
        <p class="panel-actions">
          <AlertDialogAction class="panel-button" data-variant="danger" @click="emit('confirm')">{{ label }}</AlertDialogAction>
          <AlertDialogCancel class="panel-button" data-variant="ghost">{{ t('Cancel') }}</AlertDialogCancel>
        </p>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
