<script setup vapor lang="ts">
// A cell's edit (`edit` on its column): its field and those that depend on it, as the record is now. Enter saves; a
// problem stays on its field, and one no field here owns (a sync rule's) shows below them.
import { t } from './i18n'
import { nextTick, onMounted, onScopeDispose, ref, useTemplateRef } from 'vue'
import FormFields from './FormFields.vue'
import { useForm } from './renderer/useForm'
import type { FieldSchema } from './renderer/protocol'
import { recordInput, useFormSync } from './recordForm'
import { api, Stale, type Invalid, type Record } from './api'

const props = defineProps<{ resource: string; fields: FieldSchema[]; record: Record }>()
const emit = defineEmits<{ saved: []; unchanged: []; reload: [] }>()
const form = useForm(props.fields, props.record.values)
const input = () => recordInput(props.fields, form, props.record)
useFormSync(props.resource, props.record.id, props.fields, form, input, props.record.values)
const saving = ref(false)
const problems = ref<string[]>([])
/** Someone changed the record since it loaded: Reload rereads it, dropping what was typed. */
const stale = ref('')
const root = useTemplateRef<HTMLElement>('root')

const control = "input, select, textarea, button, [tabindex]:not([tabindex='-1'])"
// Straight to the cell's field (it comes first), not the popup around it.
onMounted(() => root.value?.querySelector<HTMLElement>(`.panel-fieldset :is(${control})`)?.focus())

async function save() {
  if (saving.value) return
  // Nothing changed: nothing to send (it would only bump the version).
  if (!form.dirty.value) return void emit('unchanged')
  problems.value = []
  saving.value = true
  try {
    await api.update(props.resource, props.record.id, input(), props.record.version)
    emit('saved')
  } catch (error) {
    if (error instanceof Stale) return void (stale.value = error.message)
    if (!(error as Invalid).errors) throw error
    problems.value = form.fail((error as Invalid).errors)
    await nextTick()
    root.value?.querySelector<HTMLElement>(`[data-state='invalid'] :is([aria-invalid='true'], ${control})`)?.focus()
  } finally {
    saving.value = false
  }
}

/** Enter saves, before a control takes it (a closed select would open, a switch would flip), except where it means
 * something else: a new line, or picking from a list that is open. */
function onEnter(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (event.isComposing || target.closest("textarea, [contenteditable='true'], [aria-expanded='true']")) return
  event.preventDefault()
  event.stopPropagation()
  void save()
}

// A list picked from with the mouse closes and leaves the focus nowhere (on the page): Enter still saves.
const lost = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && document.activeElement === document.body) onEnter(event)
}
document.addEventListener('keydown', lost)
onScopeDispose(() => document.removeEventListener('keydown', lost))
</script>

<template>
  <div ref="root" data-part="cell-form" @keydown.enter.capture="onEnter">
    <FormFields :fields="fields" :form="form" />
    <ul v-if="problems.length" class="panel-notice" role="alert" data-state="warning">
      <li v-for="problem in problems" :key="problem">{{ problem }}</li>
    </ul>
    <p v-if="stale" class="panel-notice" role="alert" data-state="warning">
      {{ stale }}
      <button class="panel-button" data-part="reload" @click="emit('reload')">{{ t('Reload') }}</button>
    </p>
    <p class="panel-actions">
      <button class="panel-button" :disabled="saving" @click="save">{{ t('Save') }}</button>
      <small data-part="hint">{{ t('Enter saves · Esc cancels') }}</small>
    </p>
  </div>
</template>
