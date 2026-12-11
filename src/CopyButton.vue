<script setup vapor lang="ts">
// Copies a value as shown (`copyable` on a column or an entry); a tick confirms it for a moment.
import { ref } from 'vue'
import { t } from './i18n'

const props = defineProps<{ text: string }>()
const copied = ref(false)
async function copy() {
  await navigator.clipboard.writeText(props.text)
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <!-- `.stop`: copying a cell isn't opening its row. -->
  <button type="button" data-part="copy" :aria-label="copied ? t('Copied') : t('Copy')" :title="copied ? t('Copied') : t('Copy')" @click.stop="copy">
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4">
      <path v-if="copied" d="M3 8.5l3 3 7-7" />
      <template v-else><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M3.5 10.5h-1v-8h8v1" /></template>
    </svg>
  </button>
</template>
