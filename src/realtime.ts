import { inject, readonly, ref, shallowRef, toValue, watch, type InjectionKey, type MaybeRefOrGetter, type Ref } from 'vue'
import type { Realtime, RealtimeConnection, RealtimeSubscriber, RealtimeTransport } from '@kabinet/api'
import { authHeaders } from './api'

export const RealtimeKey: InjectionKey<RealtimeTransport[]> = Symbol('realtime')

/** The signed-in user's realtime server, from the bootstrap; `null` signed out or without one. */
export const realtimeConfig = shallowRef<Realtime | null>(null)

// One connection for the whole page: opened by the first subscription, closed with the last one.
let shared: { connection: RealtimeConnection; config: Realtime; users: number } | undefined

function acquire(transports: RealtimeTransport[], config: Realtime): RealtimeConnection | undefined {
  if (!shared) {
    const transport = transports.find(candidate => candidate.name === config.transport)
    if (!transport) {
      if (import.meta.env.DEV) console.warn(`No realtime client for "${config.transport}": nothing is pushed.`)
      return undefined
    }
    shared = { connection: transport.connect({ ...config, headers: authHeaders() }), config, users: 0 }
  }
  shared.users++
  return shared.connection
}

function release() {
  if (shared && --shared.users === 0) {
    shared.connection.disconnect()
    shared = undefined
  }
}

/**
 * Listens to a private channel of the backend's (Laravel: `Broadcast::channel('orders', …)`) while the component
 * lives, over the page's one connection. The channel may change (a record's own); `null` listens to none. Returns
 * whether the subscription is up: poll while it isn't, since without a realtime server it never is.
 */
export function useChannel(
  channel: MaybeRefOrGetter<string | null | undefined>,
  subscriber: Omit<RealtimeSubscriber, 'live'>,
): Readonly<Ref<boolean>> {
  const transports = inject(RealtimeKey, [])
  const live = ref(false)
  watch([() => toValue(channel), realtimeConfig], ([name, config], _, onCleanup) => {
    live.value = false
    const connection = name && config ? acquire(transports, config) : undefined
    if (!connection) return
    const unsubscribe = connection.subscribe(name!, { ...subscriber, live: isLive => (live.value = isLive) })
    onCleanup(() => {
      unsubscribe()
      release()
      live.value = false
    })
  }, { immediate: true })
  return readonly(live)
}
