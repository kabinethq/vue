<script setup vapor lang="ts">
// An action's file, such as an import's. A picked file is uploaded right away for this action's field
// (`POST /kabinet/uploads`); the model then holds the `{ upload }` the action sends. `accept` only narrows the
// browser's picker: the server checks the type. A browser never lets a page set a file input's value, so the
// control isn't bound to the model.
import { inject, ref, useId } from 'vue'
import { api, ActionScopeKey, type Invalid } from '../../api'
import { FieldKeyKey } from '../panel'

const model = defineModel<{ upload: string } | null>()
defineProps<{ label?: string; required?: boolean; accept?: string[]; readonly?: boolean; error?: string; helper_text?: string }>()
const helper = useId()
const scope = inject(ActionScopeKey)!
const field = inject(FieldKeyKey)!
/** 0…1 while uploading, `null` otherwise. */
const progress = ref<number | null>(null)
const problem = ref('')

async function send(file: File | undefined) {
  model.value = null
  if (!file) return
  problem.value = ''
  progress.value = 0
  try {
    model.value = { upload: (await api.upload({ ...scope, field }, file, (done) => (progress.value = done))).upload }
  } catch (error) {
    problem.value = (error as Invalid).errors?.file?.[0] ?? (error as Error).message
  } finally {
    progress.value = null
  }
}
</script>

<template>
  <label class="panel-field" :data-state="error || problem ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <input data-part="control" type="file" :accept="accept?.join(',')" :required="required" :disabled="readonly || progress !== null"
      :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error || problem ? true : undefined"
      @change="send(($event.target as HTMLInputElement).files?.[0])" />
    <progress v-if="progress !== null" data-part="progress" :value="progress" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="problem || error" data-part="error">{{ problem || error }}</small>
  </label>
</template>
