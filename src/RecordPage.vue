<script setup vapor lang="ts">
// A resource's create / edit / view screen: the `pages.create` / `pages.edit` / `pages.view` tree around
// its record, either
// as a page of its own or in a Reka `Dialog` (centred for `modal`, a side panel for `drawer`).
// Mounted per form, by key; the dialog is always open while mounted, and any close request
// (Escape, the overlay, Close) leaves the URL that opened it.
import { t } from './i18n'
import { computed, onBeforeUnmount, provide, shallowRef, watch } from 'vue'
import Dialog from './ui/Dialog.vue'
import { api, revisions, type FormMode, type Key, type PanelSchema, type Record, type Via } from './api'
import { DraftKey, formPath, resourcePath, useRouter, type Draft, type Fill } from './router'
import { flash, RecordNoticeKey, type Notice } from './useActions'
import { usePageTitle } from './pageTitle'
import Blocks, { type RecordContext } from './Blocks.vue'
import { headings } from './look'

/** `view`: the record's view page (an infolist) instead of its form. */
/** `page`: one of the resource's `pages.record`, a view page of its own. */
const props = defineProps<{ schema: PanelSchema; id: Key | null; fill?: Fill; via?: Via; mode: FormMode; view?: boolean; page?: string }>()

const record = shallowRef<Record | null>(null)
const version = shallowRef(0)
const failure = shallowRef('')
/** A newer record than the one the form shows, held back while the form has unsaved changes. */
const newer = shallowRef<Record | null>(null)
/** The form's unsaved values, if it has any (RecordEditor fills it in). */
const draft: Draft = {}

// The form loads the full record (a list row holds only the table's columns), and again whenever
// the record may have changed: saving stale values would undo what an action did. The view page loads
// its own shape of it: the entries, related records by name.
watch(() => revisions[props.schema.resource], async () => {
  if (props.id === null) return
  try {
    const loaded = await (props.view ? api.view(props.schema.resource, props.id, props.page) : api.record(props.schema.resource, props.id))
    // Reloading remounts the form: typed values would go. They stay while this record is unchanged (another one
    // of the resource changed); a change of it waits for Reload. Checked after the load: a save remounts first.
    if (draft.values?.() !== undefined) {
      if (loaded.version !== record.value?.version) newer.value = loaded
      return
    }
    show(loaded)
  } catch (error) {
    failure.value = (error as Error).message
  }
}, { immediate: true })

function show(loaded: Record) {
  record.value = loaded
  newer.value = null
  version.value++
}

// "Open as page" takes what was typed in the dialog's form along.
const router = useRouter()
provide(DraftKey, draft)
provide(RecordNoticeKey, shallowRef<Notice | null>(null))
// A dialog can't stay open in a hidden tab (a modal holds the whole page): it goes, its typed values wait in the
// entry, and it opens with them when the tab is back.
onBeforeUnmount(() => {
  if (props.mode !== 'page' && !router.shown.value && router.route.value.overlay) router.entry.draft = draft.values?.()
})
const openAsPage = () =>
  router.openAsPage(formPath({ resource: props.schema.resource, id: props.id, fill: props.fill, via: props.via, view: props.view }), draft.values?.())

// A record page closes to its record; a view or form page, to the list.
const close = () => {
  if (props.mode !== 'page') return router.closeOverlay()
  return router.go(props.page ? formPath({ resource: props.schema.resource, id: props.id, view: true }) : resourcePath(props.schema.resource))
}
/** The record page's label: the title says which of the record's pages this is. */
const recordPage = computed(() => props.schema.pages.record?.find((page) => page.name === props.page))
const pageLabel = computed(() => recordPage.value?.label ?? props.page)

const context = computed<RecordContext>(() => ({
  schema: props.schema,
  record: record.value,
  version: version.value,
  fill: props.fill,
  via: props.via,
  // An edit keeps the saved record, its new `_version` with it (it reloads through `revisions` too); a create
  // turns into the new record's edit form.
  saved: (saved) => {
    if (props.id === null) {
      router.showCreated({ resource: props.schema.resource, id: saved.id })
      return void flash(t('Created.'))
    }
    show(saved)
    flash(t('Saved.'))
  },
  close,
  // A view page's Edit opens the form the resource's way (a drawer over it, say); a view dialog's, in its place.
  placed: placedActions(blocks.value),
  edit: () => router.openForm(props.schema, props.id, undefined, props.mode === 'page' ? undefined : props.mode),
  heading: barred.value ? title.value : undefined,
  headActions: barred.value && lead.value ? lead.value.names : undefined,
}))

/** The actions the page's `actions` blocks name, wherever they sit (a section, a tab). */
function placedActions(node: unknown, names: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((child) => placedActions(child, names))
  else if (node && typeof node === 'object') {
    if ('type' in node && node.type === 'actions' && 'names' in node && Array.isArray(node.names)) names.push(...node.names)
    else Object.values(node).forEach((child) => placedActions(child, names))
  }
  return names
}

/** The resource, then the record by its title (`#key` while it loads, or from a server without titles). */
const title = computed(() => {
  if (props.id === null) return `${props.schema.label} · ${t('New')}`
  const name = record.value?.title ?? `#${props.id}`
  if (props.page) return `${props.schema.label} · ${name} · ${pageLabel.value}`
  return `${props.schema.label} · ${props.view ? name : t('Edit {record}', { record: name })}`
})
// The browser tab leads with the record: several tabs of one resource tell apart by their start.
usePageTitle(() => {
  if (props.id === null) return `${t('New')} · ${props.schema.label}`
  if (!record.value?.title) return props.schema.label
  if (props.page) return `${pageLabel.value} · ${record.value.title} · ${props.schema.label}`
  return `${props.view ? record.value.title : t('Edit {record}', { record: record.value.title })} · ${props.schema.label}`
})

const blocks = computed(() => {
  if (props.id === null) return props.schema.pages.create
  if (props.page) return recordPage.value?.layout ?? []
  return props.view ? props.schema.pages.view ?? [] : props.schema.pages.edit
})
/** Under `bar` headings a page's title goes into its first card's bar, when that card is the record's own. A
 * leading `actions` block goes into that bar too. */
const lead = computed(() => (blocks.value[0]?.type === 'actions' ? blocks.value[0] : undefined))
const barred = computed(() => props.mode === 'page' && headings.value === 'bar'
  && ['infolist', 'form'].includes(blocks.value[lead.value ? 1 : 0]?.type ?? ''))
const shown = computed(() => (barred.value && lead.value ? blocks.value.slice(1) : blocks.value))
const ready = computed(() => props.id === null || record.value !== null)
/** Hooks for a theme's or an app's CSS: `[data-resource='users'][data-view='edit']`. */
const shownAs = computed(() => (props.id === null ? 'create' : props.page ? 'page' : props.view ? 'view' : 'edit'))
</script>

<template>
  <section v-if="mode === 'page'" class="panel-page" :data-resource="schema.resource" :data-view="shownAs" :data-page="page">
    <h1 :class="{ 'panel-sr-only': barred }">{{ title }}</h1>
    <p v-if="failure" class="panel-notice" data-state="warning">{{ failure }}</p>
    <p v-if="newer" class="panel-notice" role="alert" data-state="warning">
      {{ t('This record was changed by someone else.') }}
      <button class="panel-button" data-part="reload" @click="show(newer)">{{ t('Reload') }}</button>
    </p>
    <Blocks v-if="ready" :blocks="shown" :context="context" />
  </section>

  <Dialog v-else :title="title" :variant="mode" :data-resource="schema.resource" :data-view="shownAs" :data-page="page" @close="close">
    <template #header>
      <button type="button" class="panel-button" data-variant="ghost" data-part="open-as-page"
        :aria-label="t('Open as page')" :title="t('Open as page')" @click="openAsPage">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
        </svg>
      </button>
    </template>
    <p v-if="failure" class="panel-notice" data-state="warning">{{ failure }}</p>
    <p v-if="newer" class="panel-notice" role="alert" data-state="warning">
      {{ t('This record was changed by someone else.') }}
      <button class="panel-button" data-part="reload" @click="show(newer)">{{ t('Reload') }}</button>
    </p>
    <Blocks v-if="ready" :blocks="shown" :context="context" />
  </Dialog>
</template>
