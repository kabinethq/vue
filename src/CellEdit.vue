<script setup vapor lang="ts">
// The popup of a cell's pencil: the record as it is now (a list row may lack the values of the fields that depend
// on the cell's), then its form. Reload after a conflict starts the form again from the record.
import { t } from './i18n'
import { ref, shallowRef } from 'vue'
import CellForm from './CellForm.vue'
import { withDependents } from './recordForm'
import { api, type Key, type PanelSchema, type Record } from './api'

const props = defineProps<{ schema: PanelSchema; id: Key; field: string }>()
const emit = defineEmits<{ saved: []; close: [] }>()
const fields = withDependents(props.schema.form, props.field)
const record = shallowRef<Record>()
const failed = ref(false)

function load() {
  api.record(props.schema.resource, props.id).then((loaded) => (record.value = loaded), () => (failed.value = true))
}
load()
</script>

<template>
  <CellForm v-if="record" :key="record.version" :resource="schema.resource" :fields="fields" :record="record"
    @saved="emit('saved')" @unchanged="emit('close')" @reload="load" />
  <p v-else-if="failed" class="panel-notice" role="alert">{{ t("The record couldn't be loaded.") }}</p>
  <p v-else data-part="loading">{{ t('Loading…') }}</p>
</template>
