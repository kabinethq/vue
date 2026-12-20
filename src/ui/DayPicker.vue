<script setup vapor lang="ts">
// A day (`YYYY-MM-DD`) or, with `time`, a wall time (`YYYY-MM-DDTHH:MM`): typed by segments or picked
// in a calendar. The strings stay the panel's; Temporal lives only inside.
import {
  DatePickerCalendar, DatePickerCell, DatePickerCellTrigger, DatePickerContent, DatePickerField, DatePickerGrid,
  DatePickerGridBody, DatePickerGridHead, DatePickerGridRow, DatePickerHeadCell, DatePickerHeader, DatePickerHeading,
  DatePickerInput, DatePickerNext, DatePickerPrev, DatePickerRoot, DatePickerTrigger,
} from 'reka-ui'
import { locale, t } from '../i18n'
import { loadTemporal, temporalReady } from '../temporal'
import CalendarIcon from './CalendarIcon.vue'

const model = defineModel<string | null>()
// `min`, `max`: the first and last day it takes (`YYYY-MM-DD`); `weekdays`: days of the week it doesn't, 0 Sunday … 6 Saturday.
const props = defineProps<{
  time?: boolean; week?: boolean; id?: string; readonly?: boolean; invalid?: boolean; describedby?: string
  min?: string; max?: string; weekdays?: number[]
}>()
loadTemporal()

const allowed = (day: string) => (!props.min || day >= props.min) && (!props.max || day <= props.max)
  && !props.weekdays?.includes(new Date(`${day}T00:00:00Z`).getUTCDay())
const disabled = (date: unknown) => !allowed(String(date).slice(0, 10))
const bound = (day: string | undefined, time: string) => (day ? (props.time ? Temporal.PlainDateTime.from(`${day}T${time}`) : Temporal.PlainDate.from(day)) : undefined)
// Typed or picked, a day past the limits isn't taken: the value stays as it was.
const guard = (next: unknown, details: { cancel: () => void }) => next && disabled(next) && details.cancel()

const value = () => (model.value ? (props.time ? Temporal.PlainDateTime : Temporal.PlainDate).from(model.value) : null)
const set = (next: unknown) => {
  model.value = next ? (next as Temporal.PlainDate).toString({ smallestUnit: props.time ? 'minute' : undefined } as never) : null
}
</script>

<template>
  <DatePickerRoot v-if="temporalReady" :id="id" :model-value="value()" :locale="locale" :hour-cycle="24"
    :granularity="time ? 'minute' : 'day'" :readonly="readonly" :week-starts-on="week ? 1 : undefined"
    :min-value="bound(min, '00:00')" :max-value="bound(max, '23:59')" :is-date-disabled="disabled"
    @before-update:model-value="guard" @update:model-value="set">
    <DatePickerField v-slot="{ segments }" class="panel-date" data-part="control" :data-state="invalid ? 'invalid' : undefined"
      :aria-describedby="describedby">
      <DatePickerInput v-for="(item, index) in segments" :key="item.part === 'literal' ? index : item.part" :part="item.part"
        :data-part="item.part === 'literal' ? 'literal' : 'segment'">{{ item.value }}</DatePickerInput>
      <DatePickerTrigger v-if="!readonly" data-part="open" :aria-label="t('Open calendar')"><CalendarIcon /></DatePickerTrigger>
    </DatePickerField>
    <DatePickerContent class="panel-popup panel-calendar" data-single :data-week="week || undefined" align="end" :side-offset="4" :collision-padding="8">
      <DatePickerCalendar v-slot="{ weekDays, grid }">
        <DatePickerHeader data-part="header">
          <DatePickerPrev class="panel-button" data-variant="ghost" :aria-label="t('Previous month')">‹</DatePickerPrev>
          <DatePickerHeading data-part="heading" />
          <DatePickerNext class="panel-button" data-variant="ghost" :aria-label="t('Next month')">›</DatePickerNext>
        </DatePickerHeader>
        <DatePickerGrid v-for="month in grid" :key="month.value.toString()" :value="month.value">
          <DatePickerGridHead>
            <DatePickerGridRow><DatePickerHeadCell v-for="day in weekDays" :key="day">{{ day }}</DatePickerHeadCell></DatePickerGridRow>
          </DatePickerGridHead>
          <DatePickerGridBody>
            <DatePickerGridRow v-for="(week, index) in month.rows" :key="index">
              <DatePickerCell v-for="day in week" :key="day.toString()" :value="day">
                <DatePickerCellTrigger :value="day" data-part="day" />
              </DatePickerCell>
            </DatePickerGridRow>
          </DatePickerGridBody>
        </DatePickerGrid>
      </DatePickerCalendar>
    </DatePickerContent>
  </DatePickerRoot>
</template>
