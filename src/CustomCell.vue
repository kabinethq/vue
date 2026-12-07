<script setup vapor lang="ts">
// A column's cell or a view entry drawn by the app's own component (`vendor/Component`): it gets the value, the
// whole record and the schema's props. A component this bundle doesn't have shows the value as text.
import type { Record } from './api'
import { useComponent } from './renderer/panel'

const props = defineProps<{ name: string; bind?: object; value: unknown; record: Record }>()
const component = useComponent(props.name)
</script>

<template>
  <component v-if="component" :is="component" v-bind="bind" :value="value" :record="record" />
  <template v-else>{{ value ?? '—' }}</template>
</template>
