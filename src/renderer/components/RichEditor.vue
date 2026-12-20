<script setup vapor lang="ts">
// Formatted text as HTML, on Tiptap. The server keeps only the basic markup this toolbar makes, tables included
// (protocol: RichEditor), unless the field names a wider `markup` (or is `raw`): of that the editor keeps what it can,
// without buttons for it. Tiptap loads with the first rich editor shown, not with the panel.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import type { AnyExtension, Editor } from '@tiptap/core'
import { t } from '../../i18n'

type Markup = { elements: string[]; attributes: string[] }
/** `raw` HTML is kept as given, but Tiptap can hold only this much of it: a field of any HTML needs another editor. */
const RAW: Markup = { elements: ['div', 'span'], attributes: ['class', 'style'] }
/** Attributes the basic nodes already hold (links, table cells and columns). */
const OWN_ATTRIBUTES = ['href', 'colspan', 'rowspan', 'span']

const model = defineModel<string | null>()
const props = defineProps<{
  label?: string; required?: boolean; maxLength?: number; readonly?: boolean; error?: string; helper_text?: string; markup?: Markup
  raw?: boolean; show_count?: boolean
}>()
const helper = useId()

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
  { label: 'Table', text: '▦', mark: 'table', run: (e: Editor) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
] as const

// ponytail: a browser prompt for the address; a popover when links need more than an address.
function link(e: Editor) {
  const href = window.prompt(t('Link address'), e.getAttributes('link').href ?? '')
  if (href === null) return
  if (href === '') e.chain().focus().extendMarkRange('link').unsetLink().run()
  else e.chain().focus().extendMarkRange('link').setLink({ href }).run()
}

/** The text's characters, markup left out (`show_count`). */
const count = computed(() => (changed.value, [...(editor.value?.getText() ?? '')].length))
const isActive = (button: (typeof buttons)[number]) => (changed.value, editor.value?.isActive(button.mark, 'attrs' in button ? button.attrs : undefined) ?? false)

/**
 * What a wider `markup` adds that Tiptap can hold: `div` as a block of blocks, `span` as a mark, and the attributes on
 * every node and mark. Other elements it can't represent: it drops them, and the server's copy loses them on save.
 */
function allowed(tiptap: typeof import('@tiptap/core'), markup: Markup): AnyExtension[] {
  const extensions: AnyExtension[] = []
  if (markup.elements.includes('div')) extensions.push(tiptap.Node.create({
    name: 'div', group: 'block', content: 'block+',
    parseHTML: () => [{ tag: 'div' }],
    renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
  }))
  if (markup.elements.includes('span')) extensions.push(tiptap.Mark.create({
    name: 'span',
    parseHTML: () => [{ tag: 'span' }],
    renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
  }))
  const attributes = markup.attributes.filter((name) => !OWN_ATTRIBUTES.includes(name))
  if (attributes.length) extensions.push(tiptap.Extension.create({
    name: 'allowedAttributes',
    addGlobalAttributes: () => [{
      types: '*',
      // Read as written: Tiptap's default parsing would turn `"12"` into a number.
      attributes: Object.fromEntries(attributes.map((name) => [name, { default: null, parseHTML: (element: HTMLElement) => element.getAttribute(name) }])),
    }],
  }))
  return extensions
}

onMounted(async () => {
  const [tiptap, { default: StarterKit }, { TableKit }] = await Promise.all([
    import('@tiptap/core'), import('@tiptap/starter-kit'), import('@tiptap/extension-table'),
  ])
  const { Editor } = tiptap
  if (!element.value) return
  editor.value = new Editor({
    element: element.value,
    content: model.value ?? '',
    editable: !props.readonly,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false }, trailingNode: false }),
      // A table keeps its rows and cells (with their spans); a caption, thead or tfoot is not held.
      TableKit.configure({ table: { resizable: false } }),
      ...(props.raw ? allowed(tiptap, RAW) : props.markup ? allowed(tiptap, props.markup) : []),
    ],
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
    <div ref="content" data-part="control" :aria-describedby="helper_text ? helper : undefined" :aria-invalid="error ? true : undefined"></div>
    <small v-if="show_count" data-part="count">{{ count }}</small>
    <small v-if="helper_text" :id="helper" data-part="helper">{{ helper_text }}</small>
    <small v-if="error" data-part="error">{{ error }}</small>
  </div>
</template>
