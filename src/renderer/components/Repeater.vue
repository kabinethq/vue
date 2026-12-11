<script setup vapor lang="ts">
// A list of rows, each a small form of its own `fields`. The value is the whole list; a change to one cell
// replaces it, so the form sees the field as changed. A row's errors come keyed `key.index.field`.
import { t } from '../../i18n'
import { inject, useId } from 'vue'
import type { FieldSchema, JsonValue } from '../protocol'
import { FieldKeyKey, FormErrorsKey, useComponent } from '../panel'

type Row = { [key: string]: JsonValue }
const model = defineModel<Row[] | null>()
const props = defineProps<{ label?: string; fields: FieldSchema[]; maxItems?: number; inline?: boolean; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const key = inject(FieldKeyKey, '')
const errors = inject(FormErrorsKey, {})
const components = props.fields.map((field) => useComponent(field.component))

const rows = () => model.value ?? []
/** A switch shows off when unset, so a new row's toggles start as `false`, as on a new record. */
const blank = (): Row => Object.fromEntries(props.fields.map((field) => [field.key, field.component === 'Toggle' ? false : null]))
const set = (index: number, field: string, value: JsonValue) =>
  (model.value = rows().map((row, i) => (i === index ? { ...row, [field]: value } : row)))
const add = () => (model.value = [...rows(), blank()])
const remove = (index: number) => (model.value = rows().filter((_, i) => i !== index))
</script>

<template>
  <div class="panel-field panel-repeater" role="group" :aria-label="label" :aria-describedby="helper_text ? helper : undefined" :data-state="error ? 'invalid' : undefined"
    :data-layout="inline ? 'inline' : undefined" :style="inline ? { '--repeater-fields': fields.length } : undefined">
    <span data-part="label">{{ label }}</span>
    <!-- On one line, the labels once above the rows; each row's own stay for screen readers. -->
    <div v-if="inline && rows().length" data-part="head" aria-hidden="true">
      <span v-for="field in fields" :key="field.key">{{ field.props?.label ?? field.key }}</span>
    </div>
    <ol data-part="rows">
      <li v-for="(row, index) in rows()" :key="index" data-part="row">
        <template v-for="(field, f) in fields" :key="field.key">
          <fieldset class="panel-fieldset" :data-state="field.props?.required ? 'required' : undefined">
            <component v-if="components[f]" :is="components[f]" v-bind="field.props" :readonly="readonly"
              :model-value="row[field.key]" :error="errors[`${key}.${index}.${field.key}`]"
              @update:model-value="(v: JsonValue) => set(index, field.key, v)" />
          </fieldset>
        </template>
        <button v-if="!readonly" type="button" class="panel-button" data-variant="ghost" data-part="remove"
          :aria-label="t('Remove row {row}', { row: index + 1 })" @click="remove(index)">{{ t('Remove') }}</button>
      </li>
    </ol>
    <button v-if="!readonly && (maxItems === undefined || rows().length < maxItems)" type="button"
      class="panel-button" data-variant="ghost" data-part="add" @click="add">{{ t('Add') }}</button>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
