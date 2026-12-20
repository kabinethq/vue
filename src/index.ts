import { createVaporApp, watch } from 'vue'
import { createPanel } from './renderer/createPanel'
import type { PanelOptions } from './renderer/panel'
import { outdated, setBase } from './api'
import App from './App.vue'
import { offerThemes } from './themes'
import Outdated from './Outdated.vue'
import { addMessages, setLocale } from './i18n'
import { setBasePath } from './router'
import { filePicker } from './filePicker'

export { useComponent, FieldKeyKey, FormErrorsKey, type KabinetPlugin, type PanelOptions, type Zone, type Registry } from './renderer/panel'
// For custom components and pages: the panel's reactive state over the @kabinet/api client, which they import
// from @kabinet/api itself (`api`, the errors, the `Protocol` types).
export { user, revisions, FormRecordKey, TableKey, useRecord, useTable, type TableContext } from './api'
export { toast, dismiss } from './toast'
export { openDialog, closeDialog, type DialogOptions } from './dialogs'
// An action's `event` effect, for a plugin's components to react to.
export { usePanelEvents, type PanelEventHandler } from './events'
export { useChannel } from './realtime'
export { usePageTitle } from './pageTitle'
// An editor's "browse" button: the file a plugin's picker gives.
export { pickFile, canPickFiles, type FileKind, type PickedFile } from './filePicker'
// The panel's text: `t` for a plugin's own, in the panel's language.
export { t, locale, type Messages, type Plural } from './i18n'
// For plugins that show several screens (page tabs): a screen is a `Screen` over its own `Router`; `show` puts one
// in the address bar, `shownRouter` is the one there.
export { askToLeave, Router, show, shownRouter, useRouter, type GoOptions } from './router'
export { default as Screen } from './Screen.vue'
export { default as Icon } from './Icon.vue'
export { registerIcons, type IconData } from './icons'
export { loadPlugins, pluginOption } from './runtimePlugins'
export type { PanelTheme } from './themes'
export type { LookDefaults } from './look'
// The panel's own building blocks, in its look (Reka UI underneath), for custom components and pages.
export { default as Dialog } from './ui/Dialog.vue'
export { default as ConfirmButton } from './ui/ConfirmButton.vue'
export { default as Popover } from './ui/Popover.vue'
export { default as DropdownMenu } from './ui/DropdownMenu.vue'
export { default as MenuItem } from './ui/MenuItem.vue'
export { default as Tabs } from './ui/Tabs.vue'
export { default as Checkbox } from './ui/Checkbox.vue'
export { default as Switch } from './ui/Switch.vue'
export { default as Progress } from './ui/Progress.vue'
// Not built into the renderer: an app registers them, as it would its own components.
export { default as Select } from './Select.vue'
export { default as RelationshipSelect } from './RelationshipSelect.vue'
export { default as MorphToSelect } from './MorphToSelect.vue'

/** The panel, ready to mount: `createKabinet({ base, components, overrides, realtime }).mount('#app')`. */
export function createKabinet(options: PanelOptions = {}) {
  setBase(options.base ?? '/kabinet')
  if (options.basePath) setBasePath(options.basePath)
  filePicker.value = (options.plugins ?? []).map(plugin => plugin.filePicker).filter(Boolean).at(-1) ?? null
  offerThemes([...options.themes ?? [], ...(options.plugins ?? []).flatMap(plugin => plugin.themes ?? [])])
  for (const plugin of options.plugins ?? []) addMessages(plugin.messages ?? {})
  setLocale(options.locale)
  return {
    mount(target: string | Element) {
      const app = createPanel(App, options)
      app.mount(target)
      // A 426 replaces the app: unmounting stops its timers and socket, so nothing keeps asking the server.
      watch(outdated, () => {
        app.unmount()
        createVaporApp(Outdated).mount(target)
      }, { once: true })
      return app
    },
  }
}
