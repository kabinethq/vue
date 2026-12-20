<script setup vapor lang="ts">
// An `infolist` block: the page's record read-only, one entry per value (the server has already dropped
// the entries this user may not see), with what may be done to it: its record actions, Edit, Delete /
// Restore; below, its history when the resource is audited (34). Values render as the table's cells do;
// a missing one (no related record) is "—".
import ButtonLabel from './ui/ButtonLabel.vue'
import { t } from './i18n'
import { provide, ref } from 'vue'
import { fileUrl, FormRecordKey, type PanelSchema, type Record } from './api'
import { display, linkOf } from './display'
import RecordActions from './RecordActions.vue'
import RecordDeletion from './RecordDeletion.vue'
import RecordHistory from './RecordHistory.vue'
import CustomCell from './CustomCell.vue'
import HtmlContent from './HtmlContent.vue'
import CopyButton from './CopyButton.vue'
import ValueLink from './ValueLink.vue'

const props = defineProps<{ schema: PanelSchema; record: Record; placed?: string[]; heading?: string; headActions?: string[] }>()
const emit = defineEmits<{ close: []; edit: [] }>()
provide(FormRecordKey, { resource: props.schema.resource, get record() { return props.record } })
const entries = props.schema.infolist ?? []
const actions = props.schema.actions.filter((action) => action.target === 'record' && (action.display?.on?.includes('view') ?? true)).map((action) => action.name)
  .filter((name) => !props.placed?.includes(name))
const headed = [...(props.headActions ?? []), ...actions]
/** A refused delete or restore: the server's reason. */
const refused = ref('')

/** A TableEntry's columns. */
const columnsOf = (entry: (typeof entries)[number]) => ('entries' in entry.props ? entry.props.entries : [])
type RowEntry = ReturnType<typeof columnsOf>[number]
/** A TableEntry's rows: its value is a list of flat rows (`[]` when there are none). */
const rows = (key: string) => (Array.isArray(props.record.values[key]) ? props.record.values[key] : []) as { [key: string]: unknown }[]
const cellText = (entry: RowEntry, value: unknown) =>
  value == null && entry.component !== 'BooleanEntry' ? '—' : display(entry.component, value, 'options' in entry.props ? entry.props.options : [], 'timezone' in entry.props ? entry.props.timezone : undefined)

function text(entry: (typeof entries)[number]) {
  const value = props.record.values[entry.key]
  const shown = props.record.display?.[entry.key]
  if (shown !== undefined) return shown
  return value == null && entry.component !== 'BooleanEntry' ? '—' : display(entry.component, value, 'options' in entry.props ? entry.props.options : [], 'timezone' in entry.props ? entry.props.timezone : undefined)
}
</script>

<template>
  <section class="panel-card" data-part="view">
    <div v-if="heading" data-part="head">
      <h2>{{ heading }}</h2>
      <RecordActions v-if="headed.length" :schema="schema" :record="record" :names="headed" />
    </div>
    <p v-if="record.trashed === true" class="panel-notice" data-part="trashed-mark">{{ t('Deleted. Restore it to change it.') }}</p>
    <RecordActions v-if="!heading && actions.length" :schema="schema" :record="record" :names="actions" />
    <dl class="panel-infolist">
      <div v-for="entry in entries" :key="entry.key" data-part="entry" :data-kind="entry.component"
        :data-empty="record.values[entry.key] == null || undefined">
        <dt>{{ entry.props.label }}</dt>
        <dd>
          <a v-if="entry.component === 'FileEntry' && record.values[entry.key] != null" data-part="file"
            :href="fileUrl(schema.resource, record.id, entry.key)">{{ text(entry) }}</a>
          <img v-else-if="entry.component === 'ImageEntry' && record.values[entry.key] != null" data-part="image"
            :src="fileUrl(schema.resource, record.id, entry.key, record.version)" :alt="String(record.values[entry.key])" />
          <HtmlContent v-else-if="entry.component === 'HtmlEntry' && typeof record.values[entry.key] === 'string'"
            :html="String(record.values[entry.key])" />
          <template v-else-if="entry.component === 'TableEntry'">
            <p v-if="!rows(entry.key).length" data-part="empty">—</p>
            <div v-else data-part="scroll">
              <table class="panel-table" data-part="rows">
                <thead><tr><th v-for="cell in columnsOf(entry)" :key="cell.key" :data-kind="cell.component">{{ cell.props.label }}</th></tr></thead>
                <tbody>
                  <tr v-for="(row, index) in rows(entry.key)" :key="index">
                    <td v-for="cell in columnsOf(entry)" :key="cell.key" :data-kind="cell.component">
                      <span v-if="cell.component === 'BadgeEntry' && row[cell.key] != null" data-part="badge" :data-value="row[cell.key]">{{ cellText(cell, row[cell.key]) }}</span>
                      <template v-else>{{ cellText(cell, row[cell.key]) }}</template>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <CustomCell v-else-if="entry.component.includes('/')" :name="entry.component" :bind="entry.props"
            :value="record.values[entry.key]" :record="record" />
          <ValueLink v-else :link="record.links?.[entry.key]" :url="linkOf(record.urls, entry.key)">
            <span v-if="entry.component === 'BadgeEntry' && record.values[entry.key] != null" data-part="badge"
              :data-value="record.values[entry.key]">{{ text(entry) }}</span>
            <template v-else>{{ text(entry) }}</template>
          </ValueLink>
          <CopyButton v-if="'copyable' in entry.props && entry.props.copyable && record.values[entry.key] != null" :text="String(text(entry))" />
        </dd>
      </div>
    </dl>
    <p class="panel-actions">
      <!-- `_can` only hides what would fail; the server checks again. -->
      <button v-if="record.can.update" class="panel-button" @click="emit('edit')"><ButtonLabel icon="pencil" :label="t('Edit')" /></button>
      <RecordDeletion :schema="schema" :record="record" @deleted="emit('close')"
        @refused="(message: string) => (refused = message)" />
      <button class="panel-button" data-variant="ghost" @click="emit('close')"><ButtonLabel icon="x" :label="t('Close')" /></button>
    </p>
    <p v-if="refused" class="panel-notice" role="alert" data-state="warning">{{ refused }}</p>
    <RecordHistory v-if="schema.extensions?.audit" :schema="schema" :record="record" />
  </section>
</template>
