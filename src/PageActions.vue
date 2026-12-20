<script setup vapor lang="ts">
// A custom page's own actions (protocol 1.12), beside its heading: no records, the server runs them once.
import { api, type ActionSchema } from './api'
import { useActions } from './useActions'
import ActionButtons from './ActionButtons.vue'
import ActionDialog from './ActionDialog.vue'

const props = defineProps<{ page: string; actions: ActionSchema[] }>()
const { pending, notice, start, settle } = useActions()

function run(action: ActionSchema) {
  start(action, action.label, async (values) => {
    const answer = await api.pageAction(props.page, action.name, values)
    await settle(answer.effect, `${action.label}: done.`)
  })
}
</script>

<template>
  <p class="panel-actions" data-part="page-actions">
    <ActionButtons :actions="actions" @run="run" />
  </p>
  <p v-if="notice" class="panel-notice" role="status" :data-state="notice.warning ? 'warning' : undefined" data-part="page-notice">
    {{ notice.text }}
  </p>
  <ActionDialog v-if="pending" :key="pending.title" :action="pending.action" :title="pending.title" :run="pending.run" :scope="{ page }"
    @close="pending = null" />
</template>
