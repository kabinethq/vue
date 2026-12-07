<script setup vapor lang="ts">
// A `modal` effect (30): a registry component with the action's props, in a `Dialog`. `useActions` only
// sets one whose component is registered.
import { t } from './i18n'
import { computed, inject } from 'vue'
import { RegistryKey } from './renderer/panel'
import { modal } from './useActions'
import Dialog from './ui/Dialog.vue'

const registry = inject(RegistryKey, {})
const component = computed(() => (modal.value ? registry[modal.value.component] : undefined))
</script>

<template>
  <Dialog v-if="modal && component" :title="modal.title" variant="modal" data-part="effect-modal" @close="modal = null"
    v-slot="{ close }">
    <component :is="component" v-bind="modal.props" />
    <p class="panel-actions"><button class="panel-button" data-variant="ghost" @click="close">{{ t('Close') }}</button></p>
  </Dialog>
</template>
