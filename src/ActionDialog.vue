<script setup vapor lang="ts">
// Asks for an action's form values and/or its confirmation, then runs it, in a `Dialog`. The form
// is rendered from the action's schema the way a record form is, read-only fields included, and the
// server's 422 lands on the fields, any other refusal under them. Mounted only while an action waits; closing it (Escape, Cancel, the
// overlay) puts focus back on the button that started the action.
import { t } from './i18n'
import { provide, ref } from 'vue'
import Dialog from './ui/Dialog.vue'
import { useForm } from './renderer/useForm'
import FormFields from './FormFields.vue'
import { ActionScopeKey, type ActionSchema, type Invalid, type Values } from './api'

const props = defineProps<{ action: ActionSchema; title: string; run: (values: Values) => Promise<void>; values?: Values; scope: { resource: string } | { page: string } }>()
const emit = defineEmits<{ close: [] }>()
const fields = props.action.form ?? []
provide(ActionScopeKey, { ...props.scope, action: props.action.name })
// It starts from the values given, else the fields' declared defaults, as a new record's form does.
const form = useForm(fields, props.values ?? Object.fromEntries(fields.filter((field) => field.props?.default !== undefined).map((field) => [field.key, field.props!.default])))
const running = ref(false)
/** An error the form has no field for, such as a missing selection. */
const other = ref('')

async function submit() {
  running.value = true
  other.value = ''
  try {
    // A hidden field isn't sent at all: the action never sees it (README §2).
    await props.run(Object.fromEntries(fields.filter(form.visible).map((field) => [field.key, form.values[field.key]])))
    emit('close')
  } catch (error) {
    // A refusal with only a message (403 "Only paid orders can be shipped.") is said here too: the dialog
    // stays open with it rather than failing silently.
    const errors = (error as Invalid).errors
    other.value = errors ? form.fail(errors).join(' ') : String((error as Error).message)
  } finally {
    running.value = false
  }
}
</script>

<template>
  <Dialog :title="title" :description="action.confirm" @close="emit('close')" v-slot="{ close }">
    <FormFields v-if="fields.length" :fields="fields" :form="form" />
    <p v-if="other" class="panel-notice" data-state="warning">{{ other }}</p>
    <p class="panel-actions">
      <button class="panel-button" :data-variant="action.destructive ? 'danger' : undefined" :disabled="running" @click="submit">{{ action.label }}</button>
      <button class="panel-button" data-variant="ghost" @click="close">{{ t('Cancel') }}</button>
    </p>
  </Dialog>
</template>
