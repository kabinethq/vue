<script setup vapor lang="ts">
// A row of action buttons. Actions of one `group` share a dropdown (Reka `DropdownMenu`) named after
// it, standing where the group's first action would.
import ButtonLabel from './ui/ButtonLabel.vue'
import Icon from './Icon.vue'
import { computed } from 'vue'
import DropdownMenu from './ui/DropdownMenu.vue'
import MenuItem from './ui/MenuItem.vue'
import type { ActionSchema } from './api'

/** `disabled`: all of them, or per action. `subject`: what they act on (a row's record), for screen readers —
 * a table has a Ship on every row. */
const props = defineProps<{ actions: ActionSchema[]; disabled?: boolean | ((action: ActionSchema) => boolean); subject?: string }>()
const off = (action: ActionSchema) => (typeof props.disabled === 'function' ? props.disabled(action) : !!props.disabled)
const named = (label: string) => (props.subject ? `${label}: ${props.subject}` : undefined)
const emit = defineEmits<{ run: [ActionSchema] }>()

type Item = { action: ActionSchema } | { group: string; actions: ActionSchema[] }
const items = computed(() => {
  const items: Item[] = []
  const groups = new Map<string, ActionSchema[]>()
  for (const action of props.actions) {
    if (!action.group) {
      items.push({ action })
      continue
    }
    let members = groups.get(action.group)
    if (!members) {
      groups.set(action.group, (members = []))
      items.push({ group: action.group, actions: members })
    }
    members.push(action)
  }
  return items
})
</script>

<template>
  <template v-for="item in items" :key="'action' in item ? item.action.name : `group:${item.group}`">
    <button v-if="'action' in item" class="panel-button" :data-variant="item.action.destructive ? 'danger' : 'ghost'"
      :disabled="off(item.action)" :aria-label="named(item.action.label)" @click="emit('run', item.action)">
      <ButtonLabel :label="item.action.label" :icon="item.action.icon" :show="item.action.button" />
    </button>
    <DropdownMenu v-else class="panel-button" data-variant="ghost" :disabled="item.actions.every(off)" :aria-label="named(item.group)">
      <template #trigger>{{ item.group }} <span data-part="icon" aria-hidden="true">▾</span></template>
      <MenuItem v-for="action in item.actions" :key="action.name" :danger="action.destructive" :disabled="off(action)" @select="emit('run', action)">
        <Icon v-if="action.icon" :name="action.icon" /> {{ action.label }}
      </MenuItem>
    </DropdownMenu>
  </template>
</template>
