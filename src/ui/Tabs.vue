<script setup vapor lang="ts">
// Tabs in the panel's look (Reka `Tabs`), one per label. The default slot renders a tab's content, given its
// `index`. A tab mounts on first open and then stays mounted: what it holds (a table's page, search, selection)
// survives switches, and a tab nobody opens costs nothing. `v-model` is the open tab's index, to open one from
// outside; `invalid` marks the tabs whose content has errors.
import { reactive, watch } from 'vue'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

defineProps<{ labels: string[]; invalid?: boolean[] }>()
const tab = defineModel<number>({ default: 0 })
const opened = reactive(new Set([tab.value]))
watch(tab, (index) => opened.add(index))
</script>

<template>
  <TabsRoot class="panel-tabs" :model-value="String(tab)" :unmount-on-hide="false"
    @update:model-value="(value: string | number) => (tab = Number(value))">
    <TabsList data-part="list">
      <TabsTrigger v-for="(label, i) in labels" :key="i" :value="String(i)" data-part="tab"
        :data-invalid="invalid?.[i] ? '' : undefined">{{ label }}</TabsTrigger>
    </TabsList>
    <TabsContent v-for="(_, i) in labels" :key="i" :value="String(i)" data-part="panel">
      <slot v-if="opened.has(i)" :index="i" />
    </TabsContent>
  </TabsRoot>
</template>
