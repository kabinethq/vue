<script setup vapor lang="ts">
// The fields of a record or action form. A disabled fieldset disables every control inside,
// custom components included: here, one field the server marks `readonly` (its rights, or form sync). A field whose
// `visible_when` is false isn't rendered; it shows again, with its value, as soon as it holds.
import type { FieldSchema } from './renderer/protocol'
import type { useForm } from './renderer/useForm'
import Field from './renderer/components/Field.vue'

defineProps<{ fields: FieldSchema[]; form: ReturnType<typeof useForm> }>()
</script>

<template>
  <form class="panel-form" @submit.prevent>
    <template v-for="field in fields" :key="field.key">
      <fieldset v-if="form.visible(field)" class="panel-fieldset" :disabled="form.readonly(field)"
        :data-state="form.required(field) ? 'required' : undefined" :data-width="field.props?.full_width ? 'full' : undefined">
        <Field :field="field" :form="form" />
      </fieldset>
    </template>
  </form>
</template>
