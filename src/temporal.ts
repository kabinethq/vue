/// <reference types="temporal-polyfill-lite/types/global" />
// Reka's date pickers compute with Temporal. Browsers without it (Safari for now) get the polyfill,
// fetched only when the first date picker shows up.
import { shallowRef } from 'vue'

export const temporalReady = shallowRef('Temporal' in globalThis)

let loading: Promise<void> | undefined
export function loadTemporal() {
  if (temporalReady.value) return
  loading ??= import('temporal-polyfill-lite/shim').then(({ install }) => {
    install(false)
    temporalReady.value = true
  })
}
