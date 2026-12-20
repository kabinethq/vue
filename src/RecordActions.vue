<script setup vapor lang="ts">
// An `actions` block: record actions of the page's record. The server has kept only the names this
// user may run; the open form reloads by itself afterwards (`revisions`).
import { t } from './i18n'
import { api, type ActionSchema, type PanelSchema, type Record } from './api'
import { computed, inject, useTemplateRef } from 'vue'
import { allowedActions, RecordNoticeKey, useActions, useFitting } from './useActions'
import ActionButtons from './ActionButtons.vue'
import ActionDialog from './ActionDialog.vue'

const props = defineProps<{ schema: PanelSchema; record: Record; names: string[] }>()
const named = props.schema.actions.filter((action) => action.target === 'record' && props.names.includes(action.name))
const actions = computed(() => allowedActions(props.record, named))
// In a card's heading row the CSS keeps them on one line; there the overflow goes to `⋯`.
const buttons = useFitting(useTemplateRef<HTMLElement>('row'), () => actions.value)
const { pending, notice, startOn, settle, reload } = useActions(inject(RecordNoticeKey, undefined))

function run(action: ActionSchema) {
  startOn(action, props.schema.resource, props.record.id, `${action.label} ${props.record.title ?? `#${props.record.id}`}`, async (values) => {
    const effect = await api.recordAction(props.schema.resource, props.record, action.name, values)
    await settle(effect, `${action.label}: done.`, { resource: props.schema.resource, id: props.record.id })
  })
}
</script>

<template>
  <p v-if="actions.length" ref="row" class="panel-actions" data-part="record-actions">
    <ActionButtons :actions="buttons" @run="run" />
  </p>
  <p v-if="notice" class="panel-notice" role="status" :data-state="notice.warning ? 'warning' : undefined">
    {{ notice.text }}
    <button v-if="notice.stale" class="panel-button" data-part="reload" @click="reload(schema.resource)">{{ t('Reload') }}</button>
  </p>
  <ActionDialog v-if="pending" :key="pending.title" :action="pending.action" :title="pending.title" :run="pending.run" :scope="{ resource: schema.resource }"
    @close="pending = null" />
</template>
