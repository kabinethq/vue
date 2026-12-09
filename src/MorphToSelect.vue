<script setup vapor lang="ts">
// A record of one of several resources (a morph-to relationship, such as a comment's subject): its type,
// then that type's record, from the type's own `optionsUrl`. The value is `{ type, key }`, or `null`;
// another type clears the record.
import { computed, ref, useId, watch } from 'vue'
import type { Key } from './api'
import PanelSelect from './PanelSelect.vue'
import RelationshipSelect from './RelationshipSelect.vue'

type Picked = { type: string; key: Key } | null
const model = defineModel<Picked>()
const props = defineProps<{
  label?: string; required?: boolean; readonly?: boolean; error?: string; helper_text?: string; types: { value: string; label: string; optionsUrl: string }[]
}>()
const helper = useId()
const id = useId()

/** Held apart from the value: a type is picked before its record is. */
const type = ref<string | null>(model.value?.type ?? null)
watch(() => model.value?.type, (picked) => { if (picked) type.value = picked })
const picked = computed(() => props.types.find((t) => t.value === type.value))

function pickType(value: string | null | undefined) {
  type.value = value ?? null
  model.value = null
}
function pickKey(key: unknown) {
  model.value = typeof key === 'string' && type.value ? { type: type.value, key } : null
}
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}</label>
    <PanelSelect :id="id" :model-value="type" :options="types" :empty="required ? undefined : '—'" :disabled="readonly"
      :invalid="!!error" :described-by="helper_text ? helper : undefined" @update:model-value="pickType" />
    <RelationshipSelect v-if="picked" :key="picked.value" :label="picked.label" :options-url="picked.optionsUrl"
      :model-value="model?.key ?? null" :required="required" :readonly="readonly" @update:model-value="pickKey" />
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
