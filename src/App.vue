<script setup vapor lang="ts">
import { t } from './i18n'
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import DropdownMenu from './ui/DropdownMenu.vue'
import MenuItem from './ui/MenuItem.vue'
import { api, user, type Bootstrap, type MenuEntry, type NotificationsConfig } from './api'
import { app } from './pageTitle'
import { pluginOptions } from './runtimePlugins'
import { leaving, resourcePath, shownRouter } from './router'
import LeaveDialog from './LeaveDialog.vue'
import Dialog from './ui/Dialog.vue'
import { closeDialog, dialogs } from './dialogs'
import NavItems from './NavItems.vue'
import { firstPath, groupsWith, hasPath, navTree } from './navTree'
import { showPageIn } from './navOpen'
import { PluginsKey } from './renderer/panel'
import LoginForm from './LoginForm.vue'
import NotificationBell from './NotificationBell.vue'
import { realtimeConfig } from './realtime'
import Screen from './Screen.vue'
import EffectModal from './EffectModal.vue'
import { modal } from './useActions'
import GlobalSearch from './GlobalSearch.vue'
import { dismiss, toasts } from './toast'
import { look, switcher, switchLook, useTheme } from './theme'
import { useButtons } from './buttons'
import { setPanelZone } from './display'
import { filePicker, picking, type PickedFile } from './filePicker'
import { setLocale } from './i18n'
import { chooseTheme, picker, theme, themes, useThemeSettings } from './themes'
import { headings, sentHeadings } from './look'
import { DropdownMenuItemIndicator, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator } from 'reka-ui'

/** A plugin's own main area (page tabs: several screens), instead of the one screen. */
const plugins = inject(PluginsKey) ?? []
const main = plugins.map((plugin) => plugin.layout?.main).find(Boolean)
/** What plugins put right after the panel's name. */
const headerStart = plugins.flatMap((plugin) => plugin.zones?.['header.start'] ?? [])
/** Where the shown screen is: the menu marks it. */
const route = computed(() => shownRouter.value.route.value)

const entries = ref<MenuEntry[]>([])
const notifications = shallowRef<NotificationsConfig | null>(null)
/** The header's name and logo: the server's `brand`, else the page's own title (the app's name). */
const brand = shallowRef<NonNullable<Bootstrap['brand']>>({})
const brandName = computed(() => brand.value.name ?? (app || t('Panel')))

const pagePath = (page: string) => `/pages/${encodeURIComponent(page)}`
const menu = computed(() => navTree(entries.value, pagePath))
/** The link for this exact address (a filtered list, a record), else the one for its page or resource. */
const activePath = computed(() => {
  const screen = route.value.page ? pagePath(route.value.page) : route.value.resource ? resourcePath(route.value.resource) : ''
  const address = shownRouter.value.url
  return hasPath(menu.value, address) ? address : screen
})

// The page shown opens the groups its link is in. Both change: the menu arrives after the first page.
watch(() => groupsWith(menu.value, activePath.value).join('\n'), (keys) => showPageIn(keys ? keys.split('\n') : []), { immediate: true })

// The menu belongs to whoever is signed in: load it on sign-in, drop it on sign-out. So do the dialogs, toasts and
// effect modal open: the next user mustn't see them.
watch(user, async (now, before) => {
  if (now?.id === before?.id) return
  for (const { id } of [...dialogs]) closeDialog(id)
  for (const { id } of [...toasts]) dismiss(id)
  modal.value = null
  entries.value = []
  notifications.value = null
  realtimeConfig.value = null
  if (!now) return
  const boot = await api.bootstrap()
  entries.value = boot.menu
  realtimeConfig.value = boot.notifications?.realtime ?? null
  notifications.value = boot.notifications
  brand.value = boot.brand ?? {}
  pluginOptions.value = boot.plugins ?? {}
  useTheme(boot.theme)
  useThemeSettings(boot.theme)
  useButtons(boot.buttons)
  sentHeadings.value = boot.headings
  setPanelZone(boot.timezone)
  setLocale(boot.locale)
  const home = firstPath(menu.value)
  if (home && !route.value.page && !route.value.resource) shownRouter.value.go(home, { replace: true })
})

function navigate(event: MouseEvent, url: string) {
  // A modified click opens a new tab, as with any link.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
  event.preventDefault()
  shownRouter.value.go(url)
}

// The sidebar. On a wide screen the toggle folds it away, and that is remembered; on a narrow one (the
// breakpoint matches the CSS) it is a drawer over the page, closed by default and after every navigation.
const narrowQuery = window.matchMedia('(max-width: 767.98px)')
const narrow = ref(narrowQuery.matches)
const COLLAPSED_KEY = 'panel.nav.collapsed'
/** Storage can be blocked (private mode, a sandbox): then the choice just isn't remembered. */
function storedCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}
const collapsed = ref(storedCollapsed())
const drawerOpen = ref(false)
const navShown = computed(() => (narrow.value ? drawerOpen.value : !collapsed.value))
const nav = useTemplateRef<HTMLElement>('nav')
const navToggle = useTemplateRef<HTMLButtonElement>('navToggle')

narrowQuery.addEventListener('change', (event) => {
  narrow.value = event.matches
  drawerOpen.value = false
})

function toggleNav() {
  if (narrow.value) return void (drawerOpen.value = !drawerOpen.value)
  collapsed.value = !collapsed.value
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed.value ? '1' : '0')
  } catch {}
}

// Focus follows the drawer: into it on open, back to its button on close.
watch(drawerOpen, async (open, wasOpen) => {
  await nextTick()
  if (open) nav.value?.querySelector<HTMLElement>('input, a, button')?.focus()
  else if (wasOpen && narrow.value) navToggle.value?.focus()
})
watch(() => route.value.path, () => (drawerOpen.value = false))
// The backend's headings, else the shown theme's: a theme switch may change them.
watch(headings, (style) => (document.documentElement.dataset.headings = style), { immediate: true })
// A flash belongs to the page it was said on. `sync`: one said right after a navigation is for the new page.
watch(() => route.value.path, () => dismiss('flash'), { flush: 'sync' })
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && drawerOpen.value) drawerOpen.value = false
})

/** Up to two letters for the avatar: the first of the first and last word of the name. */
/** The user's menu picks a theme by name; '' is the panel's default look. */
const pickTheme = (name: unknown) => chooseTheme(themes.value.find((offered) => offered.name === name) ?? null)

const initials = (name: string) => {
  const words = name.trim().split(/\s+/)
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

/** Why `/me` failed other than with a 401 (a guest gets the login screen): a 403, a 500, no network. */
const unavailable = ref('')
function loadMe() {
  unavailable.value = ''
  api.me().catch((error: Error) => {
    if (user.value === undefined) unavailable.value = error.message
  })
}
loadMe()
// A shorter tab low on the page must not pull the page up under the reader: the main area keeps reaching the
// bottom of the screen as last scrolled, so the space it frees goes only once it is scrolled out of view.
const content = useTemplateRef<HTMLElement>('content')
const holdHeight = () => {
  if (content.value) content.value.style.minHeight = `${innerHeight - content.value.getBoundingClientRect().top}px`
}
onMounted(() => {
  addEventListener('scroll', holdHeight, { passive: true })
  addEventListener('resize', holdHeight)
})
onBeforeUnmount(() => {
  removeEventListener('scroll', holdHeight)
  removeEventListener('resize', holdHeight)
})
</script>

<template>
  <LoginForm v-if="user === null" />
  <main v-else-if="unavailable" class="panel-outdated" data-part="unavailable" role="alert">
    <p>{{ t('The panel could not load: {error}', { error: unavailable }) }}</p>
    <button type="button" class="panel-button" @click="loadMe">{{ t('Retry') }}</button>
  </main>
  <div v-else-if="user" class="panel-layout" :data-nav="navShown ? 'open' : 'closed'">
    <header class="panel-header">
      <button ref="navToggle" type="button" class="panel-button" data-variant="ghost" data-part="nav-toggle"
        aria-controls="panel-nav" :aria-expanded="navShown" :aria-label="navShown ? t('Hide menu') : t('Show menu')" @click="toggleNav">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.5" /></svg>
      </button>
      <strong data-part="brand">
        <img v-if="brand.logo" :src="brand.logo" :alt="brandName" />
        <template v-else>{{ brandName }}</template>
      </strong>
      <div data-part="zone" data-zone="header.start">
        <component :is="part" v-for="(part, index) in headerStart" :key="index" />
      </div>
      <GlobalSearch :key="user.id" />
      <button v-if="switcher" type="button" class="panel-button" data-variant="ghost" data-part="theme" :data-look="look"
        :aria-label="t('Theme: {look}. Switch', { look: t(look) })" :title="t('Theme: {look}', { look: t(look) })" @click="switchLook">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path v-if="look === 'system'" d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
          <circle v-else-if="look === 'dark'" cx="8" cy="8" r="6" fill="currentColor" />
        </svg>
      </button>
      <NotificationBell v-if="notifications" :key="user.id" :config="notifications" />
      <DropdownMenu class="panel-button" data-variant="ghost" data-part="user" :aria-label="t('Account: {name}', { name: user.name })">
        <template #trigger>
          <span data-part="avatar" aria-hidden="true">{{ initials(user.name) }}</span>
          <span data-part="name">{{ user.name }}</span>
        </template>
        <div data-part="account">
          <strong>{{ user.name }}</strong>
          <small>{{ user.email }}</small>
        </div>
        <template v-if="picker && themes.length">
          <DropdownMenuLabel data-part="menu-label">{{ t('Theme') }}</DropdownMenuLabel>
          <DropdownMenuRadioGroup data-part="themes" :model-value="theme?.name ?? ''" @update:model-value="pickTheme">
            <DropdownMenuRadioItem v-for="choice in [{ name: '', label: t('Default') }, ...themes]" :key="choice.name"
              data-part="option" :value="choice.name">
              {{ choice.label }}
              <DropdownMenuItemIndicator data-part="check">✓</DropdownMenuItemIndicator>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator data-part="divider" />
        </template>
        <MenuItem @select="api.logout()">{{ t('Sign out') }}</MenuItem>
      </DropdownMenu>
    </header>
    <div v-if="narrow && drawerOpen" class="panel-overlay" data-part="nav-backdrop" @click="drawerOpen = false"></div>
    <nav id="panel-nav" ref="nav" class="panel-nav" :aria-label="t('Menu')">
      <NavItems :nodes="menu" :active="activePath" :navigate="navigate" />
    </nav>
    <main ref="content" class="panel-main" :inert="narrow && drawerOpen">
      <component :is="main" v-if="main" />
      <Screen v-else :key="shownRouter.id" :router="shownRouter" />
    </main>
    <EffectModal />
    <LeaveDialog v-if="leaving" :answer="leaving.answer" />
    <Dialog v-for="open in dialogs" :key="open.id" v-bind="open.attrs" :title="open.title" :description="open.description"
      :variant="open.variant" @close="closeDialog(open.id)">
      <component :is="open.component" v-bind="open.props" @close="closeDialog(open.id)" />
    </Dialog>
    <component :is="filePicker" v-if="filePicker && picking" :kind="picking.kind"
      @pick="(file: PickedFile) => picking?.answer(file)" @close="picking?.answer(null)" />
    <!-- Always in the DOM, so screen readers hear a toast come. -->
    <div class="panel-toasts" role="status">
      <div v-for="shown in toasts" :key="shown.id" class="panel-toast" data-part="toast" :data-id="shown.id">
        <component :is="shown.component" v-if="shown.component" v-bind="shown.props" @close="dismiss(shown.id)" />
        <template v-else>{{ shown.text }}</template>
      </div>
    </div>
  </div>
</template>
