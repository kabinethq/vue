<script setup vapor lang="ts">
// A Repeater whose rows are of several kinds: a row's `type` names its block, whose `fields` it shows.
// A row of a block the schema no longer has shows nothing but its remove button. Rows move up and down,
// as their order is the content's.
import { t } from '../../i18n'
import { inject, useId } from 'vue'
import type { FieldSchema, JsonValue } from '../protocol'
import { FieldKeyKey, FormErrorsKey, useComponent } from '../panel'

type Row = { type: string; [key: string]: JsonValue }
type Block = { name: string; label: string; fields: FieldSchema[] }
const model = defineModel<Row[] | null>()
const props = defineProps<{ label?: string; blocks: Block[]; maxItems?: number; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const key = inject(FieldKeyKey, '')
const errors = inject(FormErrorsKey, {})
const blocks = new Map(props.blocks.map((block) => [block.name, { ...block, components: block.fields.map((f) => useComponent(f.component)) }]))

const rows = () => model.value ?? []
/** A switch shows off when unset, so a new row's toggles start as `false`, as on a new record. */
const blank = (block: Block): Row =>
  ({ type: block.name, ...Object.fromEntries(block.fields.map((field) => [field.key, field.component === 'Toggle' ? false : null])) })
const set = (index: number, field: string, value: JsonValue) =>
  (model.value = rows().map((row, i) => (i === index ? { ...row, [field]: value } : row)))
const add = (block: Block) => (model.value = [...rows(), blank(block)])
const remove = (index: number) => (model.value = rows().filter((_, i) => i !== index))
function move(index: number, by: -1 | 1) {
  const moved = [...rows()]
  ;[moved[index], moved[index + by]] = [moved[index + by]!, moved[index]!]
  model.value = moved
}
</script>

<template>
  <div class="panel-field panel-repeater panel-builder" role="group" :aria-label="label"
    :aria-describedby="helper_text ? helper : undefined" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <ol data-part="rows">
      <li v-for="(row, index) in rows()" :key="index" data-part="row">
        <div data-part="row-header">
          <strong data-part="block">{{ blocks.get(row.type)?.label ?? row.type }}</strong>
          <template v-if="!readonly">
            <button type="button" class="panel-button" data-variant="ghost" :disabled="index === 0"
              :aria-label="t('Move row {row} up', { row: index + 1 })" @click="move(index, -1)">↑</button>
            <button type="button" class="panel-button" data-variant="ghost" :disabled="index === rows().length - 1"
              :aria-label="t('Move row {row} down', { row: index + 1 })" @click="move(index, 1)">↓</button>
            <button type="button" class="panel-button" data-variant="ghost" data-part="remove"
              :aria-label="t('Remove row {row}', { row: index + 1 })" @click="remove(index)">{{ t('Remove') }}</button>
          </template>
        </div>
        <template v-for="(field, f) in blocks.get(row.type)?.fields ?? []" :key="field.key">
          <fieldset class="panel-fieldset" :data-state="field.props?.required ? 'required' : undefined">
            <component v-if="blocks.get(row.type)!.components[f]" :is="blocks.get(row.type)!.components[f]" v-bind="field.props"
              :readonly="readonly" :model-value="row[field.key]" :error="errors[`${key}.${index}.${field.key}`]"
              @update:model-value="(v: JsonValue) => set(index, field.key, v)" />
          </fieldset>
        </template>
      </li>
    </ol>
    <div v-if="!readonly && (maxItems === undefined || rows().length < maxItems)" data-part="add">
      <button v-for="block in props.blocks" :key="block.name" type="button" class="panel-button" data-variant="ghost"
        @click="add(block)">+ {{ block.label }}</button>
    </div>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
