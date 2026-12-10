<script setup vapor lang="ts">
// A destructive button that asks first (Reka `AlertDialog`): `confirm` fires only on the dialog's own
// button. It may open inside a form's dialog, so its layer sits above that one. With `open` bound, it has no button:
// something else (a menu's item) opens it.
import ButtonLabel from './ButtonLabel.vue'
import type { ButtonShow } from '../buttons'
import { t } from '../i18n'
import {
  AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal,
  AlertDialogRoot, AlertDialogTitle, AlertDialogTrigger,
} from 'reka-ui'

withDefaults(defineProps<{ label: string; question: string; icon?: string; show?: ButtonShow; disabled?: boolean; open?: boolean }>(), { open: undefined })
const emit = defineEmits<{ confirm: []; 'update:open': [open: boolean] }>()
</script>

<template>
  <AlertDialogRoot :open="open" @update:open="(value: boolean) => emit('update:open', value)">
    <AlertDialogTrigger v-if="open === undefined" class="panel-button" data-variant="danger" :disabled="disabled"><ButtonLabel :icon="icon" :label="label" :show="show" /></AlertDialogTrigger>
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
