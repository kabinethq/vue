<script setup vapor lang="ts">
// A value (the slot) that is a link: to a record of some resource (the server's `links`, or a row's own key), opened in
// the panel as that resource opens it, or to an address (`urls`). Neither: the value alone. A record's is a real link to
// its page, so Ctrl, Cmd or a middle click opens it in a new tab. Links after it (`urls[…].links`), each by its label.
import { computed } from 'vue'
import { api, type Record, type TableBlock } from './api'
import type { linkOf } from './display'
import { formPath, href, useRouter } from './router'

const props = defineProps<{
  link?: NonNullable<Record['links']>[string]
  url?: ReturnType<typeof linkOf>
  /** How the table it's in opens its records, when not as their resource does. */
  open?: TableBlock['open']
}>()
const router = useRouter()
const path = computed(() => {
  const { resource, record: id, opens } = props.link!
  return href(formPath({ resource, id, view: opens !== 'edit', page: ['view', 'edit'].includes(opens) ? undefined : opens }))
})
async function follow(event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  const { resource, record, opens } = props.link!
  router.openAt(await api.schema(resource), record, opens, props.open)
}
</script>

<template>
  <!-- `.stop`: following the link isn't opening the row. -->
  <a v-if="link" data-part="link" :href="path" @click.stop="follow"><slot /></a>
  <a v-else-if="url?.url" data-part="link" :href="url.url" :target="url.new_tab ? '_blank' : undefined" rel="noopener" @click.stop><slot /></a>
  <slot v-else />
  <span v-if="url?.links.length" data-part="links">
    <a v-for="item in url.links" :key="item.url" :href="item.url" :target="url.new_tab ? '_blank' : undefined"
      rel="noopener" @click.stop>{{ item.label }}</a>
  </span>
</template>
