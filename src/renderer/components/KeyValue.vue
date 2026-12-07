<script setup vapor lang="ts">
// A label — value list, for a `modal` effect (30). Values are scalars: a number as in the table's columns,
// a missing one as "—".
import { number } from '../../display'

defineProps<{ items: { label: string; value: string | number | boolean | null }[] }>()

const text = (value: string | number | boolean | null) =>
  value == null ? '—' : typeof value === 'number' ? number.format(value) : String(value)
</script>

<template>
  <dl class="panel-infolist" data-part="key-value">
    <div v-for="item in items" :key="item.label" data-part="entry" :data-empty="item.value == null || undefined">
      <dt>{{ item.label }}</dt>
      <dd>{{ text(item.value) }}</dd>
    </div>
  </dl>
</template>
