<script setup vapor lang="ts">
// A related record, such as a post's author (Reka `Combobox`). The options come from the
// server, through the user's scope: typing searches there (`:filter="null"` turns Reka's own
// filtering off), and the current value's label is looked up by `?value=`, so an edit form never
// loads every option just to name the one it has. With `depends` (the values of the fields its options
// depend on) both requests carry `depends[...]`; when a parent changes the list reloads, and a value
// the server no longer offers is cleared, which in turn clears this field's own children.
import { t } from './i18n'
import {
  ComboboxAnchor, ComboboxCancel, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator,
  ComboboxPortal, ComboboxRoot, ComboboxTrigger, ComboboxViewport, type ComboboxInputChangeReason,
} from 'reka-ui'
import { computed, ref, shallowRef, useId, watch } from 'vue'
import { api, type Depends, type Key, type Option } from './api'

const model = defineModel<Key | null>()
const props = defineProps<{
  label?: string; required?: boolean; optionsUrl: string; depends?: Depends; readonly?: boolean; error?: string
}>()
const id = useId()

const options = shallowRef<Option[]>([])
/** The selected option, kept even when a search no longer lists it. */
const current = shallowRef<Option | null>(null)
const shown = computed(() =>
  current.value && !options.value.some((o) => o.value === current.value!.value) ? [current.value, ...options.value] : options.value,
)

let latest = 0
async function load(search: string) {
  const request = ++latest
  const found = await api.options(props.optionsUrl, { search, depends: props.depends })
  if (request === latest) options.value = found // a slower, older answer mustn't win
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
  current.value = shown.value.find((o) => o.value === value) ?? null
  model.value = current.value?.value ?? null
}

const labelOf = (value: unknown) => shown.value.find((o) => o.value === value)?.label ?? ''

load('')
if (model.value != null) {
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
  const check = ++checking
  if (value == null) return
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
    <ComboboxRoot :model-value="model ?? null" :filter="null" :disabled="readonly" :display-value="labelOf" open-on-click
      @update:model-value="pick">
      <ComboboxAnchor class="panel-combobox" data-part="control">
        <ComboboxInput :id="id" :model-value="text" :placeholder="t('Search…')" :required="required" :aria-invalid="error ? true : undefined"
          @update:model-value="typeSearch" />
        <ComboboxCancel v-if="!required && model != null" data-part="clear" :aria-label="t('Clear')">×</ComboboxCancel>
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
          </ComboboxViewport>
        </ComboboxContent>
      </ComboboxPortal>
    </ComboboxRoot>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
