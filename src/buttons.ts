import { shallowRef } from 'vue'
import { Ellipsis, Eye, Pencil, Plus, RotateCcw, Save, Trash2, Unlink, X } from '@lucide/icons'
import type { Bootstrap } from '@kabinet/api'
import { registerIcons } from './icons'

export type ButtonShow = NonNullable<Bootstrap['buttons']>

// How buttons show: the panel's `buttons` (bootstrap), unless an action says. A button without an icon shows its label.
export const buttonShow = shallowRef<ButtonShow>('both')

export function useButtons(show: ButtonShow | undefined) {
  buttonShow.value = show ?? 'both'
}

// The panel's own buttons draw these; an app's icons of the same name replace them.
registerIcons([Plus, Pencil, Trash2, RotateCcw, Save, X, Eye, Unlink, Ellipsis])
