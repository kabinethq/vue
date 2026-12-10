<script setup vapor lang="ts">
// An `actions` block: record actions of the page's record. The server has kept only the names this
// user may run; the open form reloads by itself afterwards (`revisions`).
import { t } from './i18n'
import { api, type ActionSchema, type PanelSchema, type Record } from './api'
import { computed, inject } from 'vue'
import { allowedActions, RecordNoticeKey, useActions } from './useActions'
import ActionButtons from './ActionButtons.vue'
import ActionDialog from './ActionDialog.vue'

const props = defineProps<{ schema: PanelSchema; record: Record; names: string[] }>()
const named = props.schema.actions.filter((action) => action.target === 'record' && props.names.includes(action.name))
const actions = computed(() => allowedActions(props.record, named))
const { pending, notice, start, settle, reload } = useActions(inject(RecordNoticeKey, undefined))

function run(action: ActionSchema) {
  start(action, `${action.label} ${props.record.title ?? `#${props.record.id}`}`, async (values) => {
    const effect = await api.recordAction(props.schema.resource, props.record, action.name, values)
    await settle(effect, `${action.label}: done.`, { resource: props.schema.resource, id: props.record.id })
  })
}
</script>

<template>
  <p v-if="actions.length" class="panel-actions" data-part="record-actions">
    <ActionButtons :actions="actions" @run="run" />
  </p>
  <p v-if="notice" class="panel-notice" role="status" :data-state="notice.warning ? 'warning' : undefined">
    {{ notice.text }}
    <button v-if="notice.stale" class="panel-button" data-part="reload" @click="reload(schema.resource)">{{ t('Reload') }}</button>
  </p>
  <ActionDialog v-if="pending" :key="pending.title" :action="pending.action" :title="pending.title" :run="pending.run"
    @close="pending = null" />
</template>
