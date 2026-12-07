<script setup vapor lang="ts">
// The search over every resource in the menu (31): a button in the header, or Ctrl/⌘ K, opens a palette — a dialog
// with a combobox and its list under it, grouped by resource. Focus stays in the field; ↑/↓ move the active
// option, Enter opens it, Escape closes the palette.
import { t } from './i18n'
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import Dialog from './ui/Dialog.vue'
import { api, type SearchGroup } from './api'
import { shownRouter } from './router'

const id = useId()
const shown = ref(false)
const term = ref('')
/** `null`: nothing asked yet (blank term). */
const groups = ref<SearchGroup[] | null>(null)
const active = ref(-1)
const failure = ref('')

const mac = /Mac|iPhone|iPad/.test(navigator.platform)

type Hit = { resource: string; id: string; title: string; subtitle?: string }
const hits = computed<Hit[]>(() => (groups.value ?? []).flatMap((group) => group.records.map((record) => ({ resource: group.resource, ...record }))))
const optionId = (index: number) => `${id}-option-${index}`
/** A hit's place in the flat list, which ↑/↓ walk across groups. */
const indexOf = (group: SearchGroup, record: { id: string }) =>
  hits.value.findIndex((hit) => hit.resource === group.resource && hit.id === record.id)

let timer: ReturnType<typeof setTimeout> | undefined
let pending: AbortController | undefined
function cancel() {
  clearTimeout(timer)
  pending?.abort()
}
// The old answer stays on screen while the new term waits its turn.
watch(term, (value) => {
  cancel()
  const q = value.trim()
  if (!q) return reset()
  timer = setTimeout(() => search(q), 250)
})

async function search(q: string) {
  const controller = (pending = new AbortController())
  try {
    const found = await api.search(q, controller.signal)
    if (controller.signal.aborted) return
    groups.value = found
    failure.value = ''
    active.value = hits.value.length ? 0 : -1
  } catch (error) {
    if (controller.signal.aborted) return
    groups.value = []
    failure.value = (error as Error).message
  }
}

function reset() {
  cancel()
  groups.value = null
  active.value = -1
  failure.value = ''
}

/** Also drops a search on its way: an answer arriving after the palette closed mustn't land in the next one. */
function close() {
  shown.value = false
  term.value = ''
  reset()
}

async function open(hit: Hit) {
  close()
  shownRouter.value.openRecord(await api.schema(hit.resource), hit.id)
}

function move(step: number) {
  if (!hits.value.length) return
  active.value = (active.value + step + hits.value.length) % hits.value.length
  document.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' })
}

function keydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') move(1)
  else if (event.key === 'ArrowUp') move(-1)
  else if (event.key === 'Enter' && hits.value[active.value]) open(hits.value[active.value])
  else return
  event.preventDefault()
}

function shortcut(event: KeyboardEvent) {
  if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  if (shown.value) close()
  else shown.value = true
}
document.addEventListener('keydown', shortcut)
onUnmounted(() => {
  document.removeEventListener('keydown', shortcut)
  cancel()
})
</script>

<template>
  <button type="button" class="panel-button" data-part="search-trigger" aria-haspopup="dialog"
    aria-keyshortcuts="Control+K Meta+K" @click="shown = true">
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" stroke-width="1.5" />
    </svg>
    <span data-part="label">{{ t('Search…') }}</span>
    <kbd>{{ mac ? '⌘' : t('Ctrl') }} K</kbd>
  </button>
  <Dialog v-if="shown" :title="t('Search')" variant="palette" class="panel-search" @close="close">
    <input v-model="term" type="search" data-part="control" :placeholder="t('Search records…')" autocomplete="off"
      role="combobox" :aria-label="t('Search everything')" aria-autocomplete="list" :aria-controls="`${id}-list`"
      :aria-expanded="groups !== null" :aria-activedescendant="active >= 0 ? optionId(active) : undefined"
      @keydown="keydown" />
    <div :id="`${id}-list`" role="listbox" :aria-label="t('Search results')" data-part="results">
      <p v-if="failure" data-part="empty" role="status">{{ failure }}</p>
      <p v-else-if="groups === null" data-part="empty">{{ t('Type to search every resource. ↑ ↓ to move, Enter to open.') }}</p>
      <p v-else-if="!groups.length" data-part="empty" role="status">No results for “{{ term.trim() }}”.</p>
      <div v-for="group in groups ?? []" :key="group.resource" role="group" :aria-labelledby="`${id}-${group.resource}`">
        <strong :id="`${id}-${group.resource}`" data-part="group">{{ group.label }}</strong>
        <div v-for="record in group.records" :key="record.id" :id="optionId(indexOf(group, record))" role="option"
          data-part="option" :aria-selected="active === indexOf(group, record)"
          @mousedown.prevent @mousemove="active = indexOf(group, record)"
          @click="open({ resource: group.resource, ...record })">
          <span>{{ record.title }}</span>
          <small v-if="record.subtitle">{{ record.subtitle }}</small>
        </div>
      </div>
    </div>
  </Dialog>
</template>
