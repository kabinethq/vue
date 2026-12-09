<script setup vapor lang="ts">
// Restore / Delete / Delete permanently of one record, as far as `_can` allows (23); shared by its
// form and its view page. Delete (to the trash, or for good with `force`) is `deleted`: the tables
// reload by `revisions`. Restore needs nothing more: the page reloads the record the same way.
// A refusal (403 policy, 409 in use / already deleted) goes up as `refused`, `''` when cleared.
import ButtonLabel from './ui/ButtonLabel.vue'
import { t } from './i18n'
import { ref } from 'vue'
import type { ResourceSchema } from './renderer/protocol'
import { api, type Record } from './api'
import ConfirmButton from './ui/ConfirmButton.vue'

const props = defineProps<{ schema: ResourceSchema; record: Record; disabled?: boolean }>()
const emit = defineEmits<{ deleted: []; refused: [string] }>()
const busy = ref(false)
const name = `${props.schema.label} #${props.record.id}`

const remove = (force: boolean) => change(async () => {
  await api.delete(props.schema.resource, props.record.id, force)
  emit('deleted')
})
const restore = () => change(() => api.restore(props.schema.resource, props.record.id))

async function change(request: () => Promise<unknown>) {
  busy.value = true
  emit('refused', '')
  try {
    await request()
  } catch (error) {
    emit('refused', (error as Error).message)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <!-- `_can` only hides what would fail; the server checks again. -->
  <button v-if="'restore' in record.can && record.can.restore" class="panel-button" :disabled="disabled || busy" @click="restore"><ButtonLabel icon="rotate-ccw" :label="t('Restore')" /></button>
  <ConfirmButton v-if="record.can.delete" icon="trash-2" :label="t('Delete')" :question="t('Delete {record}?', { record: name })" :disabled="disabled || busy" @confirm="remove(false)" />
  <ConfirmButton v-if="'force_delete' in record.can && record.can.force_delete" icon="trash-2" :label="t('Delete permanently')" :disabled="disabled || busy"
    :question="t('Permanently delete {record}? This can\'t be undone.', { record: name })" @confirm="remove(true)" />
</template>
