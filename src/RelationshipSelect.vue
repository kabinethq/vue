<script setup vapor lang="ts">
// A related record, such as a post's author (Reka `Combobox`). The options come from the
// server, through the user's scope: typing searches there (`:filter="null"` turns Reka's own
// filtering off), and the current value's label is looked up by `?value=`, so an edit form never
// loads every option just to name the one it has. With `depends` (the values of the fields its options
// depend on) both requests carry `depends[...]`; when a parent changes the list reloads, and a value
// the server no longer offers is cleared, which in turn clears this field's own children. With `multiple` (the
// records a many-to-many relationship links) the value is a list of keys, shown as chips before the search.
// Options come 50 at a time; the last item, "Show more", appends the next page.
import { t } from './i18n'
import {
  ComboboxAnchor, ComboboxCancel, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator,
  ComboboxPortal, ComboboxRoot, ComboboxTrigger, ComboboxViewport, type ComboboxInputChangeReason,
} from 'reka-ui'
import { computed, ref, shallowRef, useId, watch } from 'vue'
import { api, type Depends, type Key, type Option } from './api'

const model = defineModel<Key | Key[] | null>()
const props = defineProps<{
  label?: string; required?: boolean; optionsUrl: string; depends?: Depends; readonly?: boolean; error?: string; helper_text?: string; multiple?: boolean
}>()
const helper = useId()
const id = useId()

const options = shallowRef<Option[]>([])
/** The selected option, kept even when a search no longer lists it. */
const current = shallowRef<Option | null>(null)
/** `multiple`: the selected options, as chips, kept the same way. */
const picked = shallowRef<Option[]>([])
// `multiple` lists the search's options only: its picks are the chips.
const shown = computed(() =>
  !props.multiple && current.value && !options.value.some((o) => o.value === current.value!.value) ? [current.value, ...options.value] : options.value,
)
const keys = () => (Array.isArray(model.value) ? model.value : [])

let latest = 0
/** The pages loaded so far for the current search, and whether the server has more. */
let page = 1
const more = ref(false)
async function load(search: string, next = false) {
  const request = ++latest
  const wanted = next ? page + 1 : 1
  const found = await api.optionPage(props.optionsUrl, { search, depends: props.depends, page: wanted })
  if (request !== latest) return // a slower, older answer mustn't win
  page = wanted
  options.value = next ? [...options.value, ...found.data] : found.data
  more.value = found.more === true
}
/** Never a key: keys are strings. */
const MORE = {}
function showMore(event: Event) {
  event.preventDefault() // keeps the list open and picks nothing
  load(searched, true)
}

/** The input's text. Held here, not by Reka: Reka writes the label only when the value changes, and the
 * current value's label arrives later, from `?value=`. */
const text = ref('')

let typing: ReturnType<typeof setTimeout> | undefined
let searched = ''
/** The input also changes when Reka puts the picked label back or clears it: only typing is a search. */
function typeSearch(input: string, { reason }: { reason: ComboboxInputChangeReason | string }) {
  text.value = input
  const search = reason === 'input-change' || reason === 'input-clear' ? input.trim() : ''
  if (search === searched) return
  searched = search
  clearTimeout(typing)
  typing = setTimeout(() => load(search), 300)
}

function pick(value: unknown) {
  if (props.multiple) {
    const values = value as Key[]
    const known = [...picked.value, ...options.value]
    picked.value = values.map((v) => known.find((o) => o.value === v)!).filter(Boolean)
    model.value = values
    text.value = ''
    return
  }
  current.value = shown.value.find((o) => o.value === value) ?? null
  model.value = current.value?.value ?? null
}

function unpick(value: Key) {
  picked.value = picked.value.filter((o) => o.value !== value)
  model.value = keys().filter((v) => v !== value)
}

const labelOf = (value: unknown) => shown.value.find((o) => o.value === value)?.label ?? ''

load('')
// ponytail: one `?value=` per linked record; a list endpoint for labels when forms link many.
if (props.multiple) {
  Promise.all(keys().map((value) => api.options(props.optionsUrl, { value }))).then((found) => {
    picked.value = found.flatMap(([option]) => (option ? [option] : []))
  })
} else if (typeof model.value === 'string') {
  api.options(props.optionsUrl, { value: model.value, depends: props.depends }).then(([option]) => {
    current.value = option ?? null
    if (text.value === '') text.value = option?.label ?? ''
  })
}

// Compared as JSON: the form hands over a fresh object on every render.
let checking = 0
watch(() => JSON.stringify(props.depends ?? {}), async () => {
  load(searched)
  const value = model.value
  // ponytail: a many-to-many field keeps its picks when a parent changes
  const check = ++checking
  if (typeof value !== 'string') return
  const [option] = await api.options(props.optionsUrl, { value, depends: props.depends })
  // Still offered; or a newer parent value, or the user's own pick, has come since.
  if (option || check !== checking || model.value !== value) return
  current.value = null
  text.value = ''
  model.value = null
})
</script>

<template>
  <div class="panel-field" :data-state="error ? 'invalid' : undefined">
    <label data-part="label" :for="id">{{ label }}</label>
    <ComboboxRoot :model-value="multiple ? keys() : model ?? null" :multiple="multiple" :filter="null" :disabled="readonly"
      :display-value="multiple ? () => text : labelOf" open-on-click @update:model-value="pick">
      <ComboboxAnchor class="panel-combobox" data-part="control" :data-multiple="multiple || undefined">
        <span v-for="o in picked" v-show="multiple" :key="o.value" data-part="chip">
          {{ o.label }}
          <button v-if="!readonly" type="button" :aria-label="t('Remove {label}', { label: o.label })" @pointerdown.stop @click.stop="unpick(o.value)">×</button>
        </span>
        <ComboboxInput :id="id" :model-value="text" :placeholder="t('Search…')" :required="required && !(multiple && picked.length)"
          :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined" @update:model-value="typeSearch" />
        <ComboboxCancel v-if="!multiple && !required && model != null" data-part="clear" :aria-label="t('Clear')">×</ComboboxCancel>
        <ComboboxTrigger data-part="icon" :aria-label="t('Show options')">▾</ComboboxTrigger>
      </ComboboxAnchor>
      <ComboboxPortal>
        <ComboboxContent class="panel-popup" position="popper" :side-offset="4">
          <ComboboxViewport>
            <ComboboxEmpty data-part="empty">{{ t('Nothing found') }}</ComboboxEmpty>
            <ComboboxItem v-for="o in shown" :key="o.value" :value="o.value" data-part="option">
              {{ o.label }}
              <ComboboxItemIndicator data-part="check">✓</ComboboxItemIndicator>
            </ComboboxItem>
            <ComboboxItem v-if="more" :value="MORE" data-part="more" @select="showMore">{{ t('Show more') }}</ComboboxItem>
          </ComboboxViewport>
        </ComboboxContent>
      </ComboboxPortal>
    </ComboboxRoot>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
