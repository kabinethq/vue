<script setup vapor lang="ts">
// The user's notifications: pushed by the realtime transport the bootstrap names when the app registered a client
// for it, and polled every `poll` seconds while there is none or its subscription is down. Each time the
// subscription comes up the list is read once, so what came while it was down isn't missed. The list opens in a Reka `Popover` (rendered into <body>): Escape,
// an outside click and focus return come with it.
import { t } from './i18n'
import { inject, onUnmounted, ref } from 'vue'
import Popover from './ui/Popover.vue'
import { api, authHeaders, type Notification, type NotificationsConfig } from './api'
import { moment } from './display'
import { RealtimeKey } from './realtime'

const props = defineProps<{ config: NotificationsConfig }>()
const transports = inject(RealtimeKey, [])
const list = ref<Notification[]>([])
const unread = ref(0)

async function refresh() {
  const page = await api.notifications()
  list.value = page.data
  unread.value = page.meta.unread
}

let timer: ReturnType<typeof setInterval> | undefined

/** Polls while nothing pushes. */
function poll(on: boolean) {
  clearInterval(timer)
  timer = on ? setInterval(refresh, props.config.poll * 1000) : undefined
}

function live(isLive: boolean) {
  poll(!isLive)
  if (isLive) refresh()
}

/** Connects the registered client of the bootstrap's transport; `undefined` when there is none to connect. */
function listen({ realtime }: NotificationsConfig) {
  if (!realtime) return undefined
  const transport = transports.find((candidate) => candidate.name === realtime.transport)
  if (!transport) {
    if (import.meta.env.DEV) console.warn(`No realtime client for "${realtime.transport}": notifications are polled.`)
    return undefined
  }
  return transport.connect({ ...realtime, headers: authHeaders() }, refresh, live)
}

poll(true)
const disconnect = listen(props.config)
refresh()

onUnmounted(() => {
  poll(false)
  disconnect?.()
})

async function read(notification: Notification) {
  if (notification.read_at) return
  await api.readNotification(notification.id)
  await refresh()
}

async function readAll() {
  await api.readAllNotifications()
  await refresh()
}
</script>

<template>
  <div class="panel-notifications">
    <Popover class="panel-button" data-variant="ghost" data-part="bell" :aria-label="t('Notifications, {count} unread', { count: unread })"
      content-class="panel-notification-list" align="end">
      <template #trigger>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M4 11V7a4 4 0 0 1 8 0v4l1 1.5H3zM6.5 14a1.5 1.5 0 0 0 3 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
        </svg>
        <span v-if="unread" data-part="count">{{ unread }}</span>
      </template>
      <button v-if="unread" class="panel-button" data-variant="ghost" @click="readAll">{{ t('Mark all as read') }}</button>
      <p v-if="!list.length">{{ t('No notifications.') }}</p>
      <article v-for="n in list" :key="n.id" data-part="item" :data-status="n.status"
        :data-state="n.read_at ? 'read' : 'unread'" @click="read(n)">
        <strong>{{ n.title }}</strong>
        <span>{{ n.body }}</span>
        <time :datetime="n.created_at">{{ moment(n.created_at) }}</time>
      </article>
    </Popover>
  </div>
</template>
