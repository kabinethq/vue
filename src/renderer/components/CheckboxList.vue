<script setup vapor lang="ts">
// Several of fixed options, ticked (a role's permissions). Consecutive options of one `group` sit under its heading,
// whose own box ticks or clears all of them.
import { computed, useId } from 'vue'
import type { CheckboxOption } from '@kabinet/api'
import Checkbox from '../../ui/Checkbox.vue'

interface Group { label?: string; options: CheckboxOption[] }

const model = defineModel<string[] | null>()
const props = defineProps<{ label?: string; options: CheckboxOption[]; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const ticked = computed(() => new Set(model.value ?? []))

const groups = computed(() => props.options.reduce<Group[]>((groups, option) => {
  const last = groups.at(-1)
  if (last && last.label === option.group) last.options.push(option)
  else groups.push({ label: option.group, options: [option] })
  return groups
}, []))

function groupState(group: Group): boolean | 'indeterminate' {
  const count = group.options.filter(option => ticked.value.has(option.value)).length
  return count === 0 ? false : count === group.options.length ? true : 'indeterminate'
}

function set(values: string[], on: boolean) {
  const next = new Set(ticked.value)
  for (const value of values) on ? next.add(value) : next.delete(value)
  // In the options' order, so a save without a change sends the same list.
  model.value = props.options.map(option => option.value).filter(value => next.has(value))
}
</script>

<template>
  <fieldset class="panel-field panel-checkbox-list" :data-state="error ? 'invalid' : undefined" :disabled="readonly"
    :aria-describedby="helper_text ? helper : undefined">
    <legend data-part="label">{{ label }}</legend>
    <section v-for="(group, index) in groups" :key="index" data-part="group">
      <label v-if="group.label !== undefined" data-part="group-label">
        <Checkbox :model-value="groupState(group)" :disabled="readonly"
          @update:model-value="(on?: boolean | 'indeterminate') => set(group.options.map(option => option.value), on === true)" />
        {{ group.label }}
      </label>
      <div data-part="options">
        <label v-for="option in group.options" :key="option.value" data-part="option">
          <Checkbox :model-value="ticked.has(option.value)" :disabled="readonly"
            @update:model-value="(on?: boolean | 'indeterminate') => set([option.value], on === true)" />
          {{ option.label }}
        </label>
      </div>
    </section>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </fieldset>
</template>
