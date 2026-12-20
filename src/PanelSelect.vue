<script setup vapor lang="ts">
// The panel's one select widget (Reka `Select`): the field Select, the table's filters and the
// per-page choice all render through it, so they look and behave the same. With `empty`, the list
// starts with an item that clears the value back to `null`. A value that is no longer an option, such as a
// deleted record a saved one still names, shows as it is rather than as a blank.
import { computed } from 'vue'
import {
  SelectContent, SelectIcon, SelectItem, SelectItemIndicator, SelectItemText, SelectPortal, SelectRoot, SelectTrigger,
  SelectValue, SelectViewport,
} from 'reka-ui'
import type { Option } from './api'

const model = defineModel<string | null>()
const props = defineProps<{ options: Option[]; empty?: string; disabled?: boolean; invalid?: boolean; id?: string; ariaLabel?: string; describedBy?: string }>()
const shown = computed(() => model.value == null || props.options.some((o) => o.value === model.value)
  ? props.options : [...props.options, { value: model.value, label: model.value }])
</script>

<template>
  <SelectRoot :model-value="model ?? null" :items="shown" :disabled="disabled"
    @update:model-value="(value) => (model = (value as string | null) ?? null)">
    <SelectTrigger :id="id" :aria-label="ariaLabel" :aria-describedby="describedBy" class="panel-select" data-part="control" :aria-invalid="invalid || undefined">
      <SelectValue :placeholder="empty ?? '—'" />
      <SelectIcon data-part="icon">▾</SelectIcon>
    </SelectTrigger>
    <SelectPortal>
      <SelectContent class="panel-popup" position="popper" :side-offset="4">
        <SelectViewport>
          <!-- A `null` item: Reka shows the placeholder for it, which is the same text. -->
          <SelectItem v-if="empty !== undefined" :value="null" data-part="option">
            <SelectItemText>{{ empty }}</SelectItemText>
          </SelectItem>
          <SelectItem v-for="o in shown" :key="o.value" :value="o.value" data-part="option">
            <SelectItemText>{{ o.label }}</SelectItemText>
            <SelectItemIndicator data-part="check">✓</SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
