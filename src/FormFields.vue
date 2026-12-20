<script setup vapor lang="ts">
// The fields of a record or action form. A disabled fieldset disables every control inside,
// custom components included: here, one field the server marks `readonly` (its rights, or form sync). A field whose
// `visible_when` is false isn't rendered; it shows again, with its value, as soon as it holds.
// Fields with a `tab` show in tabs, in the order their tabs first come; the others above them. Errors mark their
// tabs, and open the first one with an error unless the open one has one too.
import { computed, ref, watch } from 'vue'
import type { FieldSchema } from './renderer/protocol'
import type { useForm } from './renderer/useForm'
import Field from './renderer/components/Field.vue'
import Tabs from './ui/Tabs.vue'

const props = defineProps<{ fields: FieldSchema[]; form: ReturnType<typeof useForm> }>()

const untabbed = computed(() => props.fields.filter((field) => !field.props?.tab))
const tabs = computed(() => {
  const tabs = new Map<string, FieldSchema[]>()
  for (const field of props.fields) {
    const tab = field.props?.tab as string | undefined
    if (tab) tabs.set(tab, [...(tabs.get(tab) ?? []), field])
  }
  return [...tabs]
})

const failed = (field: FieldSchema) => Object.keys(props.form.errors).some((key) => key === field.key || key.startsWith(`${field.key}.`))
const invalid = computed(() => tabs.value.map(([, fields]) => fields.some(failed)))
const open = ref(0)
watch(invalid, (now) => {
  if (!now[open.value] && now.includes(true)) open.value = now.indexOf(true)
})
</script>

<template>
  <form class="panel-form" @submit.prevent>
    <template v-for="field in untabbed" :key="field.key">
      <fieldset v-if="form.visible(field)" class="panel-fieldset" :disabled="form.readonly(field)"
        :data-state="form.required(field) ? 'required' : undefined" :data-width="field.props?.full_width ? 'full' : undefined">
        <Field :field="field" :form="form" />
      </fieldset>
    </template>
    <Tabs v-if="tabs.length" v-model="open" :labels="tabs.map(([label]) => label)" :invalid="invalid"
      v-slot="{ index }">
      <div class="panel-form" data-part="tab-fields">
        <template v-for="field in tabs[index]![1]" :key="field.key">
          <fieldset v-if="form.visible(field)" class="panel-fieldset" :disabled="form.readonly(field)"
            :data-state="form.required(field) ? 'required' : undefined" :data-width="field.props?.full_width ? 'full' : undefined">
            <Field :field="field" :form="form" />
          </fieldset>
        </template>
      </div>
    </Tabs>
  </form>
</template>
