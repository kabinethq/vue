<script setup vapor lang="ts">
// A `form` block: creates or edits one record (from 05, without live validation). Remounted per
// record, by key, so useForm starts from that record. The page around it carries the title.
import ButtonLabel from './ui/ButtonLabel.vue'
import { t } from './i18n'
import { inject, nextTick, onScopeDispose, provide, ref, useTemplateRef } from 'vue'
import type { JsonValue, ResourceSchema } from './renderer/protocol'
import { useForm } from './renderer/useForm'
import FormFields from './FormFields.vue'
import RecordDeletion from './RecordDeletion.vue'
import RecordActions from './RecordActions.vue'
import { api, FormRecordKey, Stale, type ActionSchema, type Invalid, type Record, type Values, type Via } from './api'
import { recordInput, useFormSync } from './recordForm'
import { DraftKey, useRouter, type Fill } from './router'

const props = defineProps<{ schema: ResourceSchema; record: Record | null; fill?: Fill; via?: Via; placed?: string[]; heading?: string; headActions?: string[] }>()
const emit = defineEmits<{ saved: [Record]; close: [] }>()
/** The record's own fields, when they depend on it, else the resource's. */
const fields = props.record?.form ?? props.schema.form
const form = useForm(fields, props.record?.values ?? defaults(), !!props.record)
// A form page opened from a dialog starts from what was typed there; the dialog's form offers it while changed.
const router = useRouter()
Object.assign(form.values, router.takeDraft())
const draft = inject(DraftKey, undefined)
const saving = ref(false)
/** Deleted, saved, or about to reload: nothing left to lose. */
const done = ref(false)
// A plain copy: history can't clone the form's reactive rows.
if (draft) draft.values = () => (form.dirty.value && !done.value ? JSON.parse(JSON.stringify(form.values)) as Values : undefined)
provide(FormRecordKey, { resource: props.schema.resource, get record() { return props.record } })
onScopeDispose(router.holdChanges(() => form.dirty.value && !done.value))
const canEdit = props.record?.can.update ?? true
const trashed = props.record?.trashed === true
/** The record actions that say they show on its edit form (`display.on`). */
const actions = props.schema.actions.filter((action) => action.target === 'record' && action.display?.on?.includes('edit')).map((action) => action.name)
  .filter((name) => !props.placed?.includes(name))
const headed = [...(props.headActions ?? []), ...actions]
/** Form actions (`fills`): they take the unsaved values and put theirs into the form, saving nothing. */
const fillers = props.schema.actions.filter((action) => action.fills)
const filling = ref('')
/** A refused delete or restore: the server's reason; or a 422's messages that no field shows. */
const refused = ref('')
/** Someone else changed the record since it loaded: Reload rereads it, and the form remounts with it,
 * dropping what was typed (no merging, on purpose). */
const stale = ref('')
/** Drops what was typed: the page then remounts the form with the record as it is now. */
function reload() {
  done.value = true
  api.touch(props.schema.resource)
}

/** A new record starts from the fields' declared defaults, then the URL's `fill` (a relation manager's
 * parent) for fields the form has: anything else in the URL is ignored. It stays editable.
 * A switch has no "unset" look: it shows off, so it starts as `false` — otherwise the form would send
 * `null` for what the user sees as off. */
function defaults() {
  const values: { [key: string]: JsonValue } = Object.fromEntries(fields.filter((field) => field.component === 'Toggle').map((field) => [field.key, false]))
  for (const field of fields) if (field.props?.default !== undefined) values[field.key] = field.props.default
  for (const field of fields) if (props.fill?.[field.key] !== undefined) values[field.key] = props.fill[field.key]!
  return values
}

const input = () => recordInput(fields, form, props.record)
useFormSync(props.schema.resource, props.record?.id ?? null, fields, form, input, props.record?.values ?? null)

const section = useTemplateRef<HTMLElement>('section')
/** The first invalid field may be out of view (a long form, a dialog): bring it in and put the cursor there. */
function showFirstError() {
  const field = section.value?.querySelector<HTMLElement>("[data-state='invalid']")
  field?.scrollIntoView({ block: 'center' })
  field?.querySelector<HTMLElement>("[aria-invalid='true'], input, select, textarea, button")?.focus({ preventScroll: true })
}

/** Runs a form action on what is typed now; a queued one is polled until its run is done. The answer's values
 * go into the form's own fields only. */
async function fill(action: ActionSchema) {
  filling.value = action.name
  refused.value = ''
  try {
    const answer = await api.formAction(props.schema.resource, action.name, input(), props.record?.id)
    const values = 'run' in answer ? await filled(answer.run) : answer.effect?.type === 'fill' ? answer.effect.values : {}
    for (const [key, value] of Object.entries(values ?? {})) if (fields.some((field) => field.key === key)) form.values[key] = value as JsonValue
  } catch (error) {
    const errors = (error as Invalid).errors
    refused.value = errors ? Object.values(errors).map((messages) => messages[0]).join(' ') : String((error as Error).message)
  } finally {
    filling.value = ''
  }
}

async function filled(id: string) {
  for (;;) {
    const run = await api.run(id)
    if (run.status === 'failed') throw new Error(t('{action}: failed.', { action: run.action }))
    if (run.status === 'completed') return run.values
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}

async function save() {
  saving.value = true
  refused.value = ''
  try {
    const saved = props.record
      ? await api.update(props.schema.resource, props.record.id, input(), props.record.version)
      : await api.create(props.schema.resource, input(), props.via)
    for (const key of Object.keys(form.errors)) delete form.errors[key]
    done.value = true
    emit('saved', saved)
  } catch (error) {
    if (error instanceof Stale) return void (stale.value = error.message)
    if (!(error as Invalid).errors) throw error
    refused.value = form.fail((error as Invalid).errors).join(' ')
    await nextTick()
    showFirstError()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section ref="section" class="panel-card" data-part="form">
    <div v-if="heading" data-part="head">
      <h2>{{ heading }}</h2>
      <RecordActions v-if="record && !trashed && headed.length" :schema="schema" :record="record" :names="headed" />
    </div>
    <p v-if="trashed" class="panel-notice" data-part="trashed-mark">{{ t('Deleted. Restore it to change it.') }}</p>
    <p v-else-if="!canEdit" class="panel-notice">{{ t('You can view this record but not change it.') }}</p>
    <RecordActions v-if="!heading && record && !trashed && actions.length" :schema="schema" :record="record" :names="actions" />
    <!-- The whole form is disabled when the record can't be changed. -->
    <fieldset class="panel-fieldset" :disabled="!canEdit">
      <FormFields :fields="fields" :form="form" />
    </fieldset>
    <p class="panel-actions">
      <button v-if="canEdit" class="panel-button" :disabled="saving" @click="save"><ButtonLabel icon="save" :label="t('Save')" /></button>
      <template v-if="canEdit">
        <button v-for="action in fillers" :key="action.name" class="panel-button" data-variant="ghost" data-part="fill"
          :disabled="saving || !!filling" :aria-busy="filling === action.name" @click="fill(action)">
          <ButtonLabel :icon="action.icon" :label="filling === action.name ? t('{action}…', { action: action.label }) : action.label" />
        </button>
      </template>
      <!-- A restored record reloads, and the form remounts editable. -->
      <RecordDeletion v-if="record" :schema="schema" :record="record" :disabled="saving" @deleted="done = true; emit('close')"
        @refused="(message: string) => (refused = message)" />
      <button class="panel-button" data-variant="ghost" @click="emit('close')"><ButtonLabel icon="x" :label="t('Close')" /></button>
    </p>
    <p v-if="refused" class="panel-notice" role="alert" data-state="warning">{{ refused }}</p>
    <p v-if="stale" class="panel-notice" role="alert" data-state="warning">
      {{ stale }}
      <button class="panel-button" data-part="reload" @click="reload">{{ t('Reload') }}</button>
    </p>
  </section>
</template>
