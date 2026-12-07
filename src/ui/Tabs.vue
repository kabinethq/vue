<script setup vapor lang="ts">
// Tabs in the panel's look (Reka `Tabs`), one per label. The default slot renders a tab's content, given its
// `index`. A tab mounts on first open and then stays mounted: what it holds (a table's page, search, selection)
// survives switches, and a tab nobody opens costs nothing.
import { reactive } from 'vue'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

defineProps<{ labels: string[] }>()
const opened = reactive(new Set([0]))
</script>

<template>
  <TabsRoot class="panel-tabs" default-value="0" :unmount-on-hide="false"
    @update:model-value="(tab: string | number) => opened.add(Number(tab))">
    <TabsList data-part="list">
      <TabsTrigger v-for="(label, i) in labels" :key="i" :value="String(i)" data-part="tab">{{ label }}</TabsTrigger>
    </TabsList>
    <TabsContent v-for="(_, i) in labels" :key="i" :value="String(i)" data-part="panel">
      <slot v-if="opened.has(i)" :index="i" />
    </TabsContent>
  </TabsRoot>
</template>
