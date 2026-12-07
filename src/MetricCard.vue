<script setup vapor lang="ts">
// One metric of a page: its numbers come from the metric's own endpoint, for the chosen range, and
// again every `refresh` seconds and after any action. A card linked to a table (`table`) counts what that
// table's filters and search select, and follows them. A failed request (403, a dropped connection…) leaves the card quiet,
// never the page broken. Charts are plain SVG: the card only ever draws bars.
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { t } from './i18n'
import Progress from './ui/Progress.vue'
import { api, revisions, type MetricBlock, type MetricData } from './api'
import { day, number } from './display'
import type { AnyOf } from './renderer/protocol'
import PanelSelect from './PanelSelect.vue'
import { useRouter } from './router'

const props = defineProps<{ block: MetricBlock }>()

const range = ref<string | null>(props.block.ranges?.[0]?.value ?? null)
// The block's `component` says which shape comes back; the template reads it through that.
const data = shallowRef<AnyOf<MetricData>>()
const failed = ref(false)

// A slow answer for the old range must not overwrite the new one.
let latest = 0
async function load() {
  const asked = ++latest
  try {
    const answer = await api.metric(props.block.name, range.value, filters.value)
    if (asked === latest) [data.value, failed.value] = [answer, false]
  } catch {
    if (asked === latest) failed.value = true
  }
}
/** Until its table is on screen, the card counts everything, as the table then shows. */
const router = useRouter()
const filters = computed(() => (props.block.table ? router.tables[props.block.table] ?? '' : ''))
// `revisions`: any action (or save) may have changed what the metric counts.
watch([range, filters, revisions], load, { immediate: true })
// A hidden tab's card waits: it loads again once shown.
const timer = props.block.refresh ? setInterval(() => router.shown.value && load(), props.block.refresh * 1000) : undefined
onUnmounted(() => clearInterval(timer))

/** A ValueMetric's change against the period before: no percentage from zero. */
const change = computed(() => {
  const { value, previous } = data.value ?? {}
  if (value === undefined || previous === undefined || value === previous) return null
  const direction = value > previous ? 'up' : 'down'
  const percent = previous === 0 ? '' : ` ${number.format(Math.abs((value - previous) / previous) * 100)}%`
  return { direction, text: `${direction === 'up' ? '↑' : '↓'}${percent}` }
})

const total = computed(() => data.value?.slices?.reduce((sum, slice) => sum + slice.value, 0) ?? 0)
const share = (value: number) => `${total.value ? (value / total.value) * 100 : 0}%`

const highest = computed(() => Math.max(1, ...(data.value?.points ?? []).map((point) => point.value)))
/** A number of the card with the block's `prefix` / `suffix` (`€`, `%`). */
const amount = (value: number) => `${props.block.prefix ?? ''}${number.format(value)}${props.block.suffix ?? ''}`
</script>

<template>
  <article class="panel-card panel-metric" :data-kind="block.component" :data-state="failed ? 'failed' : undefined">
    <header data-part="header">
      <h3>{{ block.label }}</h3>
      <PanelSelect v-if="block.ranges" v-model="range" :options="block.ranges" :aria-label="t('{label}: range', { label: block.label })" />
    </header>

    <p v-if="failed || !data" data-part="empty">—</p>

    <template v-else-if="block.component === 'ValueMetric'">
      <p data-part="value">{{ amount(data.value ?? 0) }}</p>
      <p v-if="change" data-part="change" :data-direction="change.direction">{{ change.text }}</p>
    </template>

    <template v-else-if="block.component === 'ProgressMetric'">
      <p data-part="value">{{ amount(data.value ?? 0) }} <small>/ {{ amount(data.target ?? 0) }}</small></p>
      <Progress :value="data.value ?? 0" :max="data.target ?? 0" :aria-label="block.label" />
    </template>

    <ul v-else-if="block.component === 'PartitionMetric'" data-part="slices">
      <li v-for="slice in data.slices" :key="slice.key" :data-key="slice.key">
        <span data-part="label">{{ slice.label }}</span>
        <span data-part="count">{{ number.format(slice.value) }}</span>
        <span data-part="track"><span data-part="bar" :style="{ width: share(slice.value) }" /></span>
      </li>
    </ul>

    <figure v-else-if="block.component === 'TrendMetric' && data.points?.length" data-part="trend">
      <svg :viewBox="`0 0 ${data.points.length * 10} 40`" preserveAspectRatio="none" role="img" :aria-label="block.label">
        <rect v-for="(point, i) in data.points" :key="point.label" :x="i * 10 + 1" :width="8"
          :y="40 - (point.value / highest) * 40" :height="(point.value / highest) * 40">
          <title>{{ day(point.label) }}: {{ amount(point.value) }}</title>
        </rect>
      </svg>
      <figcaption data-part="days">
        <span>{{ day(data.points[0]!.label) }}</span>
        <span>{{ day(data.points[data.points.length - 1]!.label) }}</span>
      </figcaption>
    </figure>
  </article>
</template>
