<script setup vapor lang="ts">
// The one block renderer: custom pages and a resource's own screens alike. Containers recurse;
// `table` blocks fetch their resource's schema (cached per user). `form`, `infolist` and `actions` blocks
// belong to a resource's create / edit / view page and work on its record, passed down as `context`.
import { headings } from './look'
import { inject, provide, reactive, watchEffect } from 'vue'
import Tabs from './ui/Tabs.vue'
import { api, type Block, type PanelSchema, type Record, type TableBlock, type Via } from './api'
import type { Fill } from './router'
import ResourceTable from './ResourceTable.vue'
import RecordEditor from './RecordEditor.vue'
import RecordActions from './RecordActions.vue'
import RecordView from './RecordView.vue'
import MetricCard from './MetricCard.vue'
import { RegistryKey } from './renderer/panel'

/** The resource page's record: `null` while creating. `version` remounts the form on a reload. */
export type RecordContext = {
  schema: PanelSchema
  record: Record | null
  version: number
  /** A new record's starting values from the URL. */
  fill?: Fill
  /** The relation manager a new record is made in. */
  via?: Via
  saved: (record: Record) => void
  close: () => void
  /** Opens the record's form, shown as its view is. */
  edit: () => void
  /** Actions an `actions` block of the page shows: the infolist and the form don't repeat them. */
  placed: string[]
  /** Under `bar` headings on a record's page: the page title, for its first card's bar. */
  heading?: string
  /** Under `bar`, the leading `actions` block's names: they go into that bar, before the card's own. */
  headActions?: string[]
}

const props = defineProps<{ blocks: Block[]; context?: RecordContext }>()
/** A `component` block's: only registered components, as a field's. */
const registry = inject(RegistryKey)

// A master and its details may sit anywhere on the page (another section, grid cell or tab), so every
// level sees the root's tree, not just its own children.
const page = inject<Block[]>('page', props.blocks)
provide('page', page)

/** Every table of the page, with the label of the section it sits in: a detail's hint names its master by it. */
type Placed = { table: TableBlock; section?: string }
function tables(blocks: Block[], section?: string): Placed[] {
  return blocks.flatMap((block): Placed[] => {
    if (block.type === 'table') return [{ table: block, section }]
    if (block.type === 'section') return tables(block.children, block.label ?? section)
    if (block.type === 'grid') return tables(block.children, section)
    if (block.type === 'tabs') return block.tabs.flatMap((tab) => tables(tab.children, section))
    return []
  })
}
const placed = tables(page)
/** A labelled section around just one table lends it its label and description: the table's actions then stand
 * in the section's heading, at its right. */
const lone = (block: Block) => (block.type === 'section' && block.label && block.children.length === 1 && block.children[0]!.type === 'table'
  && block.children[0]!.heading === undefined ? block.children[0] as TableBlock : undefined)

/** The table a block shows: itself, or a section's lone one. */
const tableOf = (block: Block) => (block.type === 'table' ? block : lone(block))

/** A table's own `heading`, or none; without one, a record's related table names what it lists, unless a labelled
 * section around it already does. */
/** A table's own heading; else, outside a section, its resource's name: a relation's always, any table's under bar
 * headings (a bar with no title says nothing). */
function headingOf(table: TableBlock) {
  if (table.heading !== undefined) return table.heading || undefined
  const named = headings.value === 'bar' || table.relation || table.record_filter
  return named && !placed.find((p) => p.table === table)?.section ? schemas[table.resource]?.label : undefined
}
const masterOf = (table: TableBlock) => placed.find((p) => p.table.id !== undefined && p.table.id === table.master?.block)
/** The named tables fed by `id`, down the whole chain (the server rules out cycles). */
const chainedBelow = (id: string): string[] =>
  placed.flatMap(({ table }) => (table.id && table.master?.block === id ? [table.id, ...chainedBelow(table.id)] : []))

/** A grid's `grid-template-columns`. `minmax(0, …)`: a wide child (a table) scrolls inside its cell
 * instead of stretching the column. */
function gridColumns(columns: number | number[] | undefined, children: number) {
  if (Array.isArray(columns)) return columns.map((weight) => `minmax(0, ${weight}fr)`).join(' ')
  return `repeat(${columns ?? children}, minmax(0, 1fr))`
}

const schemas = reactive<{ [resource: string]: PanelSchema }>({})

watchEffect(() => {
  for (const block of props.blocks) {
    const table = tableOf(block)
    if (table && !schemas[table.resource]) api.schema(table.resource).then((schema) => (schemas[table.resource] = schema))
  }
})
</script>

<template>
  <template v-for="(block, index) in blocks" :key="index">
    <section v-if="block.type === 'section' && !lone(block)" class="panel-card" data-part="section">
      <h2 v-if="block.label">{{ block.label }}</h2>
      <p v-if="block.description" data-part="description">{{ block.description }}</p>
      <Blocks :blocks="block.children" :context="context" />
    </section>

    <div v-else-if="block.type === 'grid'" data-part="grid" :style="{ '--grid-columns': gridColumns(block.columns, block.children.length) }">
      <Blocks :blocks="block.children" :context="context" />
    </div>

    <!-- `Tabs` mounts a tab on first open and keeps it: each table keeps its page, search and selection. -->
    <Tabs v-else-if="block.type === 'tabs'" :labels="block.tabs.map((tab) => tab.label)" v-slot="{ index: tab }">
      <Blocks :blocks="block.tabs[tab]!.children" :context="context" />
    </Tabs>

    <!-- A relation manager means nothing without the page's record (a create page). -->
    <ResourceTable v-else-if="tableOf(block) && schemas[tableOf(block)!.resource] && (!(tableOf(block)!.record_filter || tableOf(block)!.relation) || context?.record)"
      :schema="schemas[tableOf(block)!.resource]!" :block="tableOf(block)!" :record-key="context?.record?.id"
      :owner="context?.record ? { resource: context.schema.resource, canUpdate: context.record.can.update } : undefined"
      :master="masterOf(tableOf(block)!)" :below="tableOf(block)!.id ? chainedBelow(tableOf(block)!.id!) : []"
      :heading="block.type === 'section' ? block.label : headingOf(block as TableBlock)"
      :description="block.type === 'section' ? block.description : undefined" />

    <RecordEditor v-else-if="block.type === 'form' && context" :key="context.version" :heading="block === blocks[0] ? context.heading : undefined" :head-actions="block === blocks[0] ? context.headActions : undefined" :schema="context.schema"
      :record="context.record" :fill="context.fill" :via="context.via" :placed="context.placed" @saved="context.saved" @close="context.close" />

    <RecordView v-else-if="block.type === 'infolist' && context?.record" :heading="block === blocks[0] ? context.heading : undefined" :head-actions="block === blocks[0] ? context.headActions : undefined" :schema="context.schema" :record="context.record" :placed="context.placed"
      @close="context.close" @edit="context.edit" />

    <RecordActions v-else-if="block.type === 'actions' && context?.record" :schema="context.schema"
      :record="context.record" :names="block.names" />

    <MetricCard v-else-if="block.type === 'metric'" :block="block" />

    <component :is="registry?.[block.component]" v-else-if="block.type === 'component' && registry?.[block.component]"
      v-bind="block.props ?? {}" />
  </template>
</template>
