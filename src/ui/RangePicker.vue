<script setup vapor lang="ts">
// A range of days (`YYYY-MM-DD`, both inclusive): typed by segments or picked in a calendar, with named
// periods beside it. Blank means unset; `change` hands back blanks to clear.
import { shallowRef } from 'vue'
import {
  DateRangePickerCalendar, DateRangePickerCell, DateRangePickerCellTrigger, DateRangePickerContent, DateRangePickerField,
  DateRangePickerGrid, DateRangePickerGridBody, DateRangePickerGridHead, DateRangePickerGridRow, DateRangePickerHeadCell,
  DateRangePickerHeader, DateRangePickerHeading, DateRangePickerInput, DateRangePickerNext, DateRangePickerPrev,
  DateRangePickerRoot, DateRangePickerTrigger,
} from 'reka-ui'
import { locale, t } from '../i18n'
import { loadTemporal, temporalReady } from '../temporal'
import CalendarIcon from './CalendarIcon.vue'

const props = defineProps<{ from: string; to: string; presets: [label: string, from: string, to: string][]; id?: string; label: string }>()
const emit = defineEmits<{ change: [from: string, to: string] }>()
const open = shallowRef(false)
loadTemporal()

const day = (value: string) => (value ? Temporal.PlainDate.from(value) : undefined)
// Two months shown: the last one and this one, as filters mostly look back.
const months = matchMedia('(max-width: 599.98px)').matches ? 1 : 2
const lastMonth = () => Temporal.Now.plainDateISO().subtract({ months: 1 })
const value = () => (props.from || props.to ? { start: day(props.from), end: day(props.to) } : null)
/** A range applies once both ends are set, or when it's cleared; half a range is still being picked. */
function set(range: { start?: unknown; end?: unknown } | null) {
  if (!range?.start && !range?.end) return emit('change', '', '')
  if (range.start && range.end) emit('change', String(range.start), String(range.end))
}
function pick(from: string, to: string) {
  emit('change', from, to)
  open.value = false
}
</script>

<template>
  <DateRangePickerRoot v-if="temporalReady" v-model:open="open" :id="id" :model-value="value()" :locale="locale"
    :number-of-months="months" :default-placeholder="months > 1 ? lastMonth() : undefined" paged-navigation close-on-select @update:model-value="set">
    <DateRangePickerField v-slot="{ segments }" class="panel-date" data-part="control">
      <template v-for="end in (['start', 'end'] as const)" :key="end">
        <span v-if="end === 'end'" data-part="literal" aria-hidden="true">–</span>
        <DateRangePickerInput v-for="(item, index) in segments[end]" :key="item.part === 'literal' ? index : item.part"
          :part="item.part" :type="end" :data-part="item.part === 'literal' ? 'literal' : 'segment'">{{ item.value }}</DateRangePickerInput>
      </template>
      <DateRangePickerTrigger data-part="open" :aria-label="t('Open calendar')"><CalendarIcon /></DateRangePickerTrigger>
    </DateRangePickerField>
    <DateRangePickerContent class="panel-popup panel-calendar" align="start" :side-offset="4" :collision-padding="8">
      <div data-part="presets" role="group" :aria-label="t('{label} period', { label })">
        <button v-for="[name, start, end] in presets" :key="name" type="button" class="panel-button" data-variant="ghost"
          :aria-pressed="from === start && to === end" @click="pick(start, end)">{{ name }}</button>
        <button type="button" class="panel-button" data-variant="ghost" :disabled="!from && !to" @click="pick('', '')">{{ t('Clear') }}</button>
      </div>
      <DateRangePickerCalendar v-slot="{ weekDays, grid }">
        <DateRangePickerHeader data-part="header">
          <DateRangePickerPrev class="panel-button" data-variant="ghost" :aria-label="t('Previous month')">‹</DateRangePickerPrev>
          <DateRangePickerHeading data-part="heading" />
          <DateRangePickerNext class="panel-button" data-variant="ghost" :aria-label="t('Next month')">›</DateRangePickerNext>
        </DateRangePickerHeader>
        <div data-part="months">
          <DateRangePickerGrid v-for="month in grid" :key="month.value.toString()" :value="month.value">
            <DateRangePickerGridHead>
              <DateRangePickerGridRow><DateRangePickerHeadCell v-for="d in weekDays" :key="d">{{ d }}</DateRangePickerHeadCell></DateRangePickerGridRow>
            </DateRangePickerGridHead>
            <DateRangePickerGridBody>
              <DateRangePickerGridRow v-for="(week, index) in month.rows" :key="index">
                <DateRangePickerCell v-for="d in week" :key="d.toString()" :value="d">
                  <DateRangePickerCellTrigger :value="d" data-part="day" />
                </DateRangePickerCell>
              </DateRangePickerGridRow>
            </DateRangePickerGridBody>
          </DateRangePickerGrid>
        </div>
      </DateRangePickerCalendar>
    </DateRangePickerContent>
  </DateRangePickerRoot>
</template>
