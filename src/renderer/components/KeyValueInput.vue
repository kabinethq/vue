<script setup vapor lang="ts">
// Pairs of a key and its text; the value is a JSON object. The rows are kept here, so a blank or repeated key
// stays on screen while it is typed; the object leaves them out (a repeated key: its last row wins).
import { t } from '../../i18n'
import { ref, useId, watch } from 'vue'

type Pairs = Record<string, string>
const model = defineModel<Pairs | null>()
const props = defineProps<{ label?: string; key_label?: string; value_label?: string; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()

const rows = ref<[string, string][]>([])
const asObject = (list: [string, string][]): Pairs => Object.fromEntries(list.filter(([key]) => key.trim() !== ''))
const same = (a: Pairs | null | undefined, b: Pairs) => JSON.stringify(a ?? {}) === JSON.stringify(b)
// A value from outside (the record loaded, a reset) replaces the rows; our own write doesn't.
watch(model, (value) => { if (!same(value, asObject(rows.value))) rows.value = Object.entries(value ?? {}) }, { immediate: true })

const write = (list: [string, string][]) => { rows.value = list; model.value = asObject(list) }
const set = (index: number, part: 0 | 1, text: string) =>
  write(rows.value.map((row, i) => (i === index ? (part === 0 ? [text, row[1]] : [row[0], text]) : row)))
const keyLabel = () => props.key_label ?? t('Key')
const valueLabel = () => props.value_label ?? t('Value')
</script>

<template>
  <div class="panel-field panel-key-value" role="group" :aria-label="label" :aria-describedby="helper_text ? helper : undefined" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <div v-if="rows.length" data-part="head" aria-hidden="true"><span>{{ keyLabel() }}</span><span>{{ valueLabel() }}</span></div>
    <ol data-part="rows">
      <li v-for="(row, index) in rows" :key="index" data-part="row">
        <input data-part="control" :value="row[0]" :readonly="readonly" :aria-label="`${keyLabel()} ${index + 1}`" @input="set(index, 0, ($event.target as HTMLInputElement).value)" />
        <input data-part="control" :value="row[1]" :readonly="readonly" :aria-label="`${valueLabel()} ${index + 1}`" @input="set(index, 1, ($event.target as HTMLInputElement).value)" />
        <button v-if="!readonly" type="button" class="panel-button" data-variant="ghost" data-part="remove"
          :aria-label="t('Remove row {row}', { row: index + 1 })" @click="write(rows.filter((_, i) => i !== index))">{{ t('Remove') }}</button>
      </li>
    </ol>
    <button v-if="!readonly" type="button" class="panel-button" data-variant="ghost" data-part="add" @click="rows = [...rows, ['', '']]">{{ t('Add') }}</button>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
