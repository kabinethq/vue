<script setup vapor lang="ts">
// A record's file field (32). A picked or dropped file is uploaded right away; the model then holds the
// `Upload` to save, or (`from_media`) a file picked in the plugin's file picker, saved by its URL. The record's own value is its file's name (a string); Remove sets `null`. The form
// sends the field only when the model differs from what the record has (RecordEditor).
// `accept` / `max_size` are checked here only as a hint: the server decides, and its 422 replaces the hint.
import { t } from '../../i18n'
import { computed, inject, onScopeDispose, ref, useId } from 'vue'
import { api, fileUrl, FormRecordKey, type Invalid, type Upload } from '../../api'
import { FieldKeyKey } from '../panel'
import { canPickFiles, pickFile, type PickedFile } from '../../filePicker'

const model = defineModel<string | Upload | PickedFile | null>()
const props = defineProps<{
  label?: string; required?: boolean; accept?: string[]; max_size?: number; readonly?: boolean; error?: string; helper_text?: string; image?: boolean; from_media?: boolean
}>()
const helper = useId()
const form = inject(FormRecordKey)!
const field = inject(FieldKeyKey)!
const input = ref<HTMLInputElement>()
/** 0…1 while uploading, `null` otherwise. */
const progress = ref<number | null>(null)
const problem = ref('')
const dragging = ref(false)
/** A picked image's local preview, until saved. */
const preview = ref('')
const revoke = () => preview.value && URL.revokeObjectURL(preview.value)
onScopeDispose(revoke)

const pending = computed(() => typeof model.value === 'object' && model.value !== null)
const name = computed(() => (typeof model.value === 'string' ? model.value : model.value?.name))
/** The saved file, served by the record; only for the value the record still has. */
const saved = computed(() => typeof model.value === 'string' && form.record
  ? fileUrl(form.resource, form.record.id, field, props.image ? form.record.version : undefined)
  : undefined)
const src = computed(() => (model.value && typeof model.value === 'object' && 'url' in model.value ? model.value.url : pending.value ? preview.value : saved.value))

function hint(file: File) {
  const dot = file.name.lastIndexOf('.')
  const extension = dot < 0 ? '' : file.name.slice(dot).toLowerCase()
  if (props.accept && !props.accept.includes(extension)) return t('The file must be a file of type: {types}.', { types: props.accept.join(', ') })
  if (props.max_size && file.size > props.max_size) return t('The file must not be greater than {size} kilobytes.', { size: props.max_size / 1024 })
  return ''
}

async function send(file: File | undefined) {
  if (!file || progress.value !== null) return
  problem.value = hint(file)
  progress.value = 0
  try {
    const upload = await api.upload({ resource: form.resource, record: form.record?.id, field }, file, (done) => (progress.value = done))
    revoke()
    preview.value = props.image ? URL.createObjectURL(file) : ''
    problem.value = ''
    model.value = upload
  } catch (error) {
    const message = (error as Invalid).errors?.file?.[0]
    problem.value = message ?? (error as Error).message
  } finally {
    progress.value = null
    if (input.value) input.value.value = '' // the same file again is a new pick
  }
}

async function pick() {
  const file = await pickFile(props.image ? 'image' : 'file')
  if (!file) return
  revoke()
  preview.value = ''
  problem.value = ''
  model.value = file
}

/** A disabled fieldset (a readonly field, a record the user can't change) disables the input: dropping too. */
function drop(event: DragEvent) {
  dragging.value = false
  if (!props.readonly && !input.value?.matches(':disabled')) send(event.dataTransfer?.files[0])
}
</script>

<template>
  <div class="panel-field panel-file" :data-state="problem || error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <div data-part="dropzone" :data-state="dragging ? 'over' : undefined"
      @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="drop">
      <img v-if="image && src" data-part="preview" :src="src" :alt="name" />
      <a v-if="saved" data-part="file" :href="saved" :target="image ? '_blank' : undefined">{{ name }}</a>
      <span v-else-if="name" data-part="file">{{ name }} <small>{{ t('(not saved yet)') }}</small></span>
      <span v-else data-part="empty">{{ t('No file') }}</span>
      <progress v-if="progress !== null" data-part="progress" :value="progress" max="1" />
      <span data-part="buttons">
        <label class="panel-button" data-variant="ghost">
          {{ name ? t('Replace') : t('Choose file') }}
          <input ref="input" data-part="control" type="file" :accept="accept?.join(',')" :disabled="readonly"
            :aria-describedby="helper_text ? helper : undefined" :aria-invalid="problem || error ? true : undefined"
            @change="send(($event.target as HTMLInputElement).files?.[0])" />
        </label>
        <button v-if="from_media && canPickFiles()" type="button" class="panel-button" data-variant="ghost" data-part="pick"
          :disabled="readonly" @click="pick">{{ t('From the library') }}</button>
        <button v-if="name" type="button" class="panel-button" data-variant="ghost" data-part="remove" :disabled="readonly"
          @click="model = null">{{ t('Remove') }}</button>
      </span>
    </div>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="problem || error" data-part="error">{{ problem || error }}</small>
  </div>
</template>
