<script setup vapor lang="ts">
// One schema field: resolves its component from the registry and binds the form state.
import { computed, provide } from 'vue'
import type { FieldSchema } from '../protocol'
import { FieldKeyKey, FormErrorsKey, useComponent } from '../panel'
import { modal } from '../../useActions'

const props = defineProps<{ field: FieldSchema; form: ReturnType<typeof import('../useForm').useForm> }>()
const component = useComponent(props.field.component)
provide(FieldKeyKey, props.field.key)
provide(FormErrorsKey, props.form.errors)
// Form rules, not component props. Static options go in narrowed to the current values; a field with
// server options and parents gets their values as `depends`, for its requests; one with form sync, the
// server's `required`. `readonly` sums up what makes a field read-only (its rights, form sync, create-only): a
// disabled fieldset stops inputs, not an editor's contenteditable, so the component is told too.
const { visible_when: _visible, depends_on: dependsOn, sync_on: _sync, options, hint, ...bindProps } = props.field.props ?? {}
const bound = computed(() => ({
  ...bindProps,
  readonly: props.form.readonly(props.field),
  ...(props.form.states[props.field.key] ? { required: props.form.required(props.field) } : {}),
  ...(options === undefined ? {} : { options: props.form.options(props.field) }),
  ...(dependsOn && bindProps.optionsUrl ? { depends: props.form.depends(props.field) } : {}),
  // A date's limit by another field (`{ field }`) goes in as that field's value.
  ...(isRef(bindProps.min_date) ? { min_date: props.form.value(bindProps.min_date.field) } : {}),
  ...(isRef(bindProps.max_date) ? { max_date: props.form.value(bindProps.max_date.field) } : {}),
}))
function isRef(limit: unknown): limit is { field: string } {
  return typeof limit === 'object' && limit !== null && 'field' in limit
}
const shown = (value: unknown) => (value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value))
</script>

<template>
  <!-- A fieldset's first legend stays usable when the fieldset is disabled, so a read-only field's hint still opens. -->
  <legend v-if="hint" data-part="hint-button">
    <button type="button" class="panel-button" data-variant="ghost" :aria-label="hint.title" :title="hint.title"
      @click="modal = { title: hint.title, component: 'Html', props: { html: hint.html } }">?</button>
  </legend>
  <!-- A component this bundle doesn't have: its value, read-only, so the rest of the form still works. -->
  <label v-if="!component" class="panel-field" data-state="unknown">
    <span data-part="label">{{ field.props?.label }}</span>
    <output data-part="control">{{ shown(form.value(field.key)) }}</output>
  </label>
  <component
    v-else
    :is="component"
    v-bind="bound"
    :model-value="form.value(field.key)"
    :error="form.errors[field.key]"
    :data-changed="form.changed(field.key) || undefined"
    @update:model-value="(v: unknown) => (form.values[field.key] = v)"
  />
</template>
