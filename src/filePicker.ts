// A file the user already has somewhere, picked in a plugin's own dialog (a file library), for an editor's
// "browse" button. The panel has no picker of its own: a plugin brings one (`KabinetPlugin.filePicker`), and the
// panel shows it over the page while a `pickFile` waits.
import { shallowRef, type Component } from 'vue'

export type FileKind = 'image' | 'file'
export type PickedFile = { url: string; name: string }

/** The plugin's picker: gets `kind`, emits `pick` with a `PickedFile`, or `close`. */
export const filePicker = shallowRef<Component | null>(null)
/** The open request, while the picker shows. */
export const picking = shallowRef<{ kind: FileKind; answer: (file: PickedFile | null) => void } | null>(null)

/** Whether a plugin picks files: an editor offers its "browse" button only then. */
export const canPickFiles = () => filePicker.value !== null

/** Asks the user for a file; `null` when they cancel, or when no plugin picks files. */
export function pickFile(kind: FileKind): Promise<PickedFile | null> {
  if (!filePicker.value) return Promise.resolve(null)
  picking.value?.answer(null)
  return new Promise((resolve) => {
    picking.value = { kind, answer: (file) => { picking.value = null; resolve(file) } }
  })
}
