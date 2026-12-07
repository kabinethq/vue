<script setup vapor lang="ts">
// The view page's "History" (34): who changed the record, when and how, newest first. Loaded again with every
// reload of the record, which follows any action, save, delete or restore (`revisions`).
import { t } from './i18n'
import { shallowRef, watch } from 'vue'
import { api, type AuditEvent, type Option, type PanelSchema, type Record } from './api'
import type { Protocol } from '@kabinet/api'
import type { FieldSchema } from './renderer/protocol'
import { ago, moment } from './display'

const props = defineProps<{ schema: PanelSchema; record: Record }>()
const events = shallowRef<AuditEvent[] | null>(null)
const failure = shallowRef('')

watch(() => props.record, async (record) => {
  try {
    events.value = await api.audit(props.schema.resource, record.id)
    failure.value = ''
  } catch (error) {
    failure.value = (error as Error).message
  }
}, { immediate: true })

const types = { created: 'Created', updated: 'Updated', deleted: 'Deleted', restored: 'Restored', action: 'Action' }
const actionLabel = (name: string) => props.schema.actions.find((action) => action.name === name)?.label ?? name

/** An action's own label; a change an action made of another kind (a delete) says both. */
function what(event: AuditEvent) {
  if (!event.action) return t(types[event.type])
  return event.type === 'action' ? actionLabel(event.action) : `${t(types[event.type])} (${actionLabel(event.action)})`
}

const field = (key: string): FieldSchema | undefined => props.schema.form.find((field) => field.key === key)
const label = (key: string) => String(field(key)?.props?.label ?? key)

/** A Select's value by its option's label; a Repeater's by its number of rows; a morph's as its type and key; anything else as it came. */
function value(key: string, value: Protocol.FieldValue) {
  if (value === null) return '—'
  if (Array.isArray(value)) return value.length === 1 ? '1 row' : `${value.length} rows`
  if (typeof value === 'object') return `${value.type} ${value.key}`
  const options = field(key)?.props?.options as Option[] | undefined
  return options?.find((option) => option.value === value)?.label ?? String(value)
}
</script>

<template>
  <section data-part="history">
    <h3>{{ t('History') }}</h3>
    <p v-if="failure" class="panel-notice" data-state="warning">{{ failure }}</p>
    <p v-else-if="events?.length === 0" data-part="empty">{{ t('No changes yet') }}</p>
    <ol v-else-if="events">
      <li v-for="event in events" :key="event.id" data-part="event" :data-type="event.type">
        <p data-part="summary">
          <strong>{{ what(event) }}</strong>
          · {{ event.user?.name ?? t('System') }}
          · <time :datetime="event.at" :title="moment(event.at)">{{ ago(event.at) }}</time>
        </p>
        <ul v-if="Object.keys(event.changes).length" data-part="changes">
          <li v-for="(change, key) in event.changes" :key="key">
            {{ label(String(key)) }}: <span data-part="from">{{ value(String(key), change.from) }}</span>
            → <span data-part="to">{{ value(String(key), change.to) }}</span>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
