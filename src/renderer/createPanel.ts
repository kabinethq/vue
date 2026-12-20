import { createVaporApp, vaporInteropPlugin, type VaporComponent } from 'vue'
import { createRegistry, LoginNoteKey, PluginsKey, RegistryKey, type PanelOptions } from './panel'
import { RealtimeKey } from '../realtime'
import { loadIconsWith, registerIcons } from '../icons'
import TextInput from './components/TextInput.vue'
import MarkdownEditor from './components/MarkdownEditor.vue'
import RichEditor from './components/RichEditor.vue'
import CodeEditor from './components/CodeEditor.vue'
import NumberInput from './components/NumberInput.vue'
import DatePicker from './components/DatePicker.vue'
import DateTimePicker from './components/DateTimePicker.vue'
import Toggle from './components/Toggle.vue'
import CheckboxList from './components/CheckboxList.vue'
import Password from './components/Password.vue'
import FileInput from './components/FileInput.vue'
import KeyValue from './components/KeyValue.vue'
import Html from './components/Html.vue'
import KeyValueInput from './components/KeyValueInput.vue'
import ColorInput from './components/ColorInput.vue'
import FileUpload from './components/FileUpload.vue'
import ImageUpload from './components/ImageUpload.vue'
import Repeater from './components/Repeater.vue'
import Builder from './components/Builder.vue'

const builtins = { TextInput, MarkdownEditor, RichEditor, CodeEditor, NumberInput, DatePicker, DateTimePicker, Toggle, CheckboxList, KeyValueInput, ColorInput, Password, FileInput, KeyValue, Html, FileUpload, ImageUpload, Repeater, Builder }

/**
 * Creates the panel app. The panel's own components are Vapor; the standard widgets come from
 * Reka UI, a VDOM library, so the interop plugin is always on (it adds the VDOM runtime).
 */
export function createPanel(root: VaporComponent, options: PanelOptions = {}, rootProps?: Record<string, unknown>) {
  const app = createVaporApp(root, rootProps).use(vaporInteropPlugin)
  app.provide(RegistryKey, createRegistry(builtins, options))
  app.provide(RealtimeKey, [...options.realtime ?? [], ...(options.plugins ?? []).flatMap(plugin => plugin.realtime ?? [])])
  app.provide(LoginNoteKey, options.loginNote ?? '')
  app.provide(PluginsKey, options.plugins ?? [])
  registerIcons(options.icons ?? [])
  if (options.iconLoader) loadIconsWith(options.iconLoader)
  for (const plugin of options.plugins ?? []) registerIcons(plugin.icons ?? [])
  for (const plugin of options.plugins ?? []) plugin.install?.(app)
  return app
}
