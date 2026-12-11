<script setup vapor lang="ts">
// A row of action buttons. Actions of one `group` share a dropdown (Reka `DropdownMenu`) named after
// it, standing where the group's first action would. With `menu`, all of them share one, behind an icon, with the
// default slot's items (more MenuItems, `more` says there are) after them. Actions that say `display.menu` share a
// `⋯` menu at the end.
import ButtonLabel from './ui/ButtonLabel.vue'
import Icon from './Icon.vue'
import { computed } from 'vue'
import DropdownMenu from './ui/DropdownMenu.vue'
import MenuItem from './ui/MenuItem.vue'
import type { ActionSchema } from './api'
import { t } from './i18n'

/** `disabled`: all of them, or per action. `subject`: what they act on (a row's record), for screen readers —
 * a table has a Ship on every row. */
const props = defineProps<{ actions: ActionSchema[]; disabled?: boolean | ((action: ActionSchema) => boolean); subject?: string; menu?: string; more?: boolean }>()
const off = (action: ActionSchema) => (typeof props.disabled === 'function' ? props.disabled(action) : !!props.disabled)
const named = (label: string) => (props.subject ? `${label}: ${props.subject}` : undefined)
const emit = defineEmits<{ run: [ActionSchema] }>()

type Item = { action: ActionSchema } | { group: string; actions: ActionSchema[] }
/** The `⋯` menu's group: no label an app could give. */
const MORE = '\u0000more'
const items = computed(() => {
  const items: Item[] = []
  const groups = new Map<string, ActionSchema[]>()
  for (const action of props.actions) {
    const group = props.menu ?? (action.display?.menu ? MORE : action.display?.group)
    if (!group) {
      items.push({ action })
      continue
    }
    let members = groups.get(group)
    if (!members) {
      groups.set(group, (members = []))
      items.push({ group, actions: members })
    }
    members.push(action)
  }
  if (props.menu && props.more && !groups.has(props.menu)) items.push({ group: props.menu, actions: [] })
  const more = items.findIndex((item) => 'group' in item && item.group === MORE)
  if (more >= 0) items.push(...items.splice(more, 1))
  return items
})
</script>

<template>
  <template v-for="item in items" :key="'action' in item ? item.action.name : `group:${item.group}`">
    <button v-if="'action' in item" class="panel-button" :data-variant="item.action.destructive ? 'danger' : 'ghost'"
      :disabled="off(item.action)" :aria-label="named(item.action.label)" @click="emit('run', item.action)">
      <ButtonLabel :label="item.action.label" :icon="item.action.icon" :show="item.action.display?.show" />
    </button>
    <DropdownMenu v-else class="panel-button" data-variant="ghost" :disabled="!more && item.actions.every(off)" :aria-label="named(item.group === MORE ? t('More actions') : item.group)">
      <template #trigger>
        <ButtonLabel v-if="menu || item.group === MORE" icon="ellipsis" :label="item.group === MORE ? t('More actions') : item.group" show="icon" />
        <template v-else>{{ item.group }} <span data-part="icon" aria-hidden="true">▾</span></template>
      </template>
      <slot v-if="menu" name="first" />
      <MenuItem v-for="action in item.actions" :key="action.name" :danger="action.destructive" :disabled="off(action)" @select="emit('run', action)">
        <Icon v-if="action.icon" :name="action.icon" /> {{ action.label }}
      </MenuItem>
      <slot v-if="menu" />
    </DropdownMenu>
  </template>
</template>
