<script setup vapor lang="ts">
// One level of the menu: its links and groups, a group's items one level in. At the top a line parts the pages
// from the resources.
import Icon from './Icon.vue'
import NavItems from './NavItems.vue'
import type { NavNode } from './navTree'
import { openGroups, setGroupOpen } from './navOpen'
import { href } from './router'

/** `nested`: inside a group, where pages and resources go unparted. */
defineProps<{ nodes: NavNode[]; active: string; navigate: (event: MouseEvent, path: string) => void; nested?: boolean }>()
</script>

<template>
  <template v-for="(node, index) in nodes" :key="node.kind === 'link' ? `${node.path}:${node.label}` : `group:${node.label}`">
    <hr v-if="!nested && index > 0 && !node.page && nodes[index - 1].page" data-part="divider" />
    <a v-if="node.kind === 'link' && node.external" :href="node.path" data-part="link"
      v-bind="/^https?:/i.test(node.path) ? { target: '_blank', rel: 'noopener' } : {}">
      <Icon v-if="node.icon" :name="node.icon" />{{ node.label }}
    </a>
    <a v-else-if="node.kind === 'link'" :href="href(node.path)" data-part="link"
      :data-state="node.path === active ? 'active' : undefined" @click="navigate($event, node.path)">
      <Icon v-if="node.icon" :name="node.icon" />{{ node.label }}
    </a>
    <details v-else data-part="group" :open="openGroups.has(node.key)"
      @toggle="setGroupOpen(node.key, ($event.target as HTMLDetailsElement).open)">
      <summary data-part="group-label"><Icon v-if="node.icon" :name="node.icon" />{{ node.label }}</summary>
      <NavItems :nodes="node.children" :active="active" :navigate="navigate" nested />
    </details>
  </template>
</template>
