<script setup vapor lang="ts">
// One screen: what its router's path shows (a custom page, a resource's index, a form page) and the dialog open
// over it. The panel has one; page tabs mount one per tab. A hidden one keeps its page as it was, but not its
// dialog: a modal holds the whole page, so it waits for the screen to be shown again (RecordPage keeps its values).
import { t } from './i18n'
import { computed, provide, ref, shallowRef, watch } from 'vue'
import Dialog from './ui/Dialog.vue'
import { api, user, type ActionSchema, type Block, type FormMode, type Key, type PanelSchema, type Via } from './api'
import { dialogMode, formPath, RouterKey, type Fill, type FormTarget, type Router } from './router'
import Blocks from './Blocks.vue'
import RecordPage from './RecordPage.vue'
import PageActions from './PageActions.vue'
import { usePageTitle } from './pageTitle'
import { headings } from './look'

const props = defineProps<{ router: Router }>()
provide(RouterKey, props.router)
const route = props.router.route

/** What the path shows: a tree of blocks (a custom page or a resource's index), or a form page. */
type Shown = { label: string; blocks: Block[]; page?: string; actions?: ActionSchema[] } | { schema: PanelSchema; id: Key | null; fill?: Fill; via?: Via; view?: boolean; page?: string }
const screen = shallowRef<Shown | null>(null)
/** The form open over the screen, from `?form=`. */
const overlay = shallowRef<{ schema: PanelSchema; id: Key | null; fill?: Fill; via?: Via; view?: boolean; mode?: FormMode } | null>(null)
const failure = ref('')
/** Why the overlay's form couldn't open: shown in a dialog, so the page under it stays. */
const overlayFailure = ref('')

/** Loads in order: a slower, older answer mustn't replace a newer one. */
function latest(fail: (message: string) => void) {
  let current = 0
  return async <T>(load: () => Promise<T>, apply: (value: T) => void) => {
    const request = ++current
    try {
      const value = await load()
      if (request === current) apply(value)
    } catch (error) {
      if (request === current) fail((error as Error).message)
    }
  }
}

const loadScreen = latest((message) => (failure.value = message))
watch([() => user.value?.id, () => route.value.path], () => {
  screen.value = null
  failure.value = ''
  const { page, resource, form } = route.value
  if (!user.value) return
  if (page) loadScreen(() => api.page(page), (found) => (screen.value = { label: found.title ?? found.label, blocks: found.layout, page, actions: found.actions }))
  else if (resource) {
    loadScreen(() => api.schema(resource), (schema) => {
      if (form?.view && !viewable(schema, form)) return void props.router.go(formPath({ ...form, view: false }), { replace: true })
      screen.value = form ? { schema, ...form } : { label: schema.title ?? schema.label, blocks: schema.pages.index }
    })
  }
}, { immediate: true })

const loadOverlay = latest((message) => {
  overlay.value = null
  overlayFailure.value = message
})
watch([() => user.value?.id, () => route.value.overlay?.resource, () => route.value.overlay?.id, () => route.value.overlay?.view], () => {
  const target = route.value.overlay
  overlayFailure.value = ''
  if (!user.value || !target) return void (overlay.value = null)
  loadOverlay(() => api.schema(target.resource), (schema) => (overlay.value = { schema, ...target, view: viewable(schema, target) }))
}, { immediate: true })

/** A record's link opens its view page; a resource with none (no infolist) has only its form to show. */
function viewable(schema: PanelSchema, target: FormTarget) {
  return !!target.view && (target.page !== undefined || schema.infolist !== undefined)
}

/** Under bar headings an index's lone table carries the title as its card's bar; the h1 stays for screen readers. */
const titled = computed(() => {
  const shown = screen.value
  if (!shown || !('blocks' in shown) || shown.page || headings.value !== 'bar') return null
  const [only] = shown.blocks
  return shown.blocks.length === 1 && only?.type === 'table' && only.heading === undefined ? [{ ...only, heading: shown.label }] : null
})

// A custom page or an index names the screen; a record's screen names it itself (RecordPage).
usePageTitle(() => (screen.value && 'label' in screen.value ? screen.value.label : ''), props.router)
</script>

<template>
  <p v-if="failure" class="panel-notice" data-state="warning">{{ failure }}</p>
  <template v-else-if="screen">
    <RecordPage v-if="'schema' in screen" :key="`${screen.schema.resource}:${screen.id}:${screen.view}:${screen.page}`" :schema="screen.schema" :id="screen.id"
      :fill="screen.fill" :via="screen.via" :view="screen.view" :page="screen.page" mode="page" />
    <section v-else class="panel-page" :data-page="screen.page" :data-resource="screen.page ? undefined : route.resource"
      :data-view="screen.page ? 'page' : 'index'">
      <header v-if="screen.page && screen.actions?.length" data-part="page-header">
        <h1>{{ screen.label }}</h1>
        <PageActions :page="screen.page" :actions="screen.actions" />
      </header>
      <h1 v-else :class="{ 'panel-sr-only': titled }">{{ screen.label }}</h1>
      <Blocks :blocks="titled ?? screen.blocks" />
    </section>
  </template>
  <template v-if="router.shown.value">
    <RecordPage v-if="overlay" :key="`${overlay.schema.resource}:${overlay.id}:${overlay.view}`" :schema="overlay.schema" :id="overlay.id"
      :fill="overlay.fill" :via="overlay.via" :view="overlay.view"
      :mode="overlay.mode ?? dialogMode(overlay.schema, overlay.view)" />
    <Dialog v-else-if="overlayFailure" :title="route.overlay?.resource ?? ''" variant="modal" @close="router.closeOverlay()" v-slot="{ close }">
      <p class="panel-notice" data-state="warning">{{ overlayFailure }}</p>
      <p class="panel-actions"><button class="panel-button" data-variant="ghost" @click="close">{{ t('Close') }}</button></p>
    </Dialog>
  </template>
</template>
