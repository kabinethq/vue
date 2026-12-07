<script setup vapor lang="ts">
// Formatted text as HTML, on Tiptap. The server keeps only the markup this toolbar makes (protocol: RichEditor),
// so the editor offers nothing more. Tiptap loads with the first rich editor shown, not with the panel.
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { Editor } from '@tiptap/core'
import { t } from '../../i18n'

const model = defineModel<string | null>()
const props = defineProps<{ label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string }>()

const element = useTemplateRef<HTMLDivElement>('content')
const editor = shallowRef<Editor>()
const changed = ref(0) // bumps on every transaction, so the toolbar's active states re-read the editor

const buttons = [
  { label: 'Bold', text: 'B', mark: 'bold', run: (e: Editor) => e.chain().focus().toggleBold().run() },
  { label: 'Italic', text: 'I', mark: 'italic', run: (e: Editor) => e.chain().focus().toggleItalic().run() },
  { label: 'Heading', text: 'H2', mark: 'heading', attrs: { level: 2 }, run: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { label: 'Subheading', text: 'H3', mark: 'heading', attrs: { level: 3 }, run: (e: Editor) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { label: 'Bulleted list', text: '•', mark: 'bulletList', run: (e: Editor) => e.chain().focus().toggleBulletList().run() },
  { label: 'Numbered list', text: '1.', mark: 'orderedList', run: (e: Editor) => e.chain().focus().toggleOrderedList().run() },
  { label: 'Quote', text: '❝', mark: 'blockquote', run: (e: Editor) => e.chain().focus().toggleBlockquote().run() },
  { label: 'Link', text: '🔗', mark: 'link', run: link },
] as const

// ponytail: a browser prompt for the address; a popover when links need more than an address.
function link(e: Editor) {
  const href = window.prompt(t('Link address'), e.getAttributes('link').href ?? '')
  if (href === null) return
  if (href === '') e.chain().focus().extendMarkRange('link').unsetLink().run()
  else e.chain().focus().extendMarkRange('link').setLink({ href }).run()
}

const isActive = (button: (typeof buttons)[number]) => (changed.value, editor.value?.isActive(button.mark, 'attrs' in button ? button.attrs : undefined) ?? false)

onMounted(async () => {
  const [{ Editor }, { default: StarterKit }] = await Promise.all([import('@tiptap/core'), import('@tiptap/starter-kit')])
  if (!element.value) return
  editor.value = new Editor({
    element: element.value,
    content: model.value ?? '',
    editable: !props.readonly,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false }, trailingNode: false })],
    onUpdate: ({ editor }) => { model.value = editor.isEmpty ? '' : editor.getHTML() },
    onTransaction: () => { changed.value++ },
  })
})
onBeforeUnmount(() => editor.value?.destroy())

// A reset or a server sync replaces the value: show it, without echoing it back as an edit.
watch(model, (value) => {
  const shown = editor.value
  if (shown && (value ?? '') !== (shown.isEmpty ? '' : shown.getHTML())) shown.commands.setContent(value ?? '', { emitUpdate: false })
})
watch(() => props.readonly, (readonly) => editor.value?.setEditable(!readonly))
</script>

<template>
  <div class="panel-field" data-kind="RichEditor" :data-state="error ? 'invalid' : undefined">
    <span data-part="label">{{ label }}</span>
    <div v-if="!readonly" data-part="toolbar" role="toolbar" :aria-label="label">
      <button v-for="button in buttons" :key="button.label" type="button" :aria-label="t(button.label)" :title="t(button.label)"
        :aria-pressed="isActive(button)" :disabled="!editor" @click="editor && button.run(editor)">{{ button.text }}</button>
    </div>
    <div ref="content" data-part="control" :aria-invalid="error ? true : undefined"></div>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
