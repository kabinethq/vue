<script setup vapor lang="ts">
// HTML from the server (an HtmlEntry's), in a shadow root: the page's styles don't reach into it and its markup
// can't restyle the page. The server already keeps only the RichEditor's markup (its `markup`, such as `class` and
// `style`, or anything when `raw`); where the browser has the Sanitizer API, `setHTML` drops anything that could run
// once more.
import { onMounted, useTemplateRef, watch } from 'vue'

const props = defineProps<{ html: string }>()
const host = useTemplateRef<HTMLDivElement>('host')

// Theme tokens are custom properties, which cross the shadow boundary; font and color inherit.
const sheet = new CSSStyleSheet()
sheet.replaceSync(`
  :host { display: block; overflow-wrap: anywhere; }
  :first-child { margin-top: 0; } :last-child { margin-bottom: 0; }
  p, ul, ol, pre, blockquote { margin: 0 0 0.6em; }
  h2, h3 { margin: 0.8em 0 0.4em; line-height: 1.25; } h2 { font-size: 1.2em; } h3 { font-size: 1.05em; }
  ul, ol { padding-left: 1.4em; }
  a { color: var(--panel-accent, LinkText); }
  blockquote { padding-left: 0.75em; border-left: 3px solid var(--panel-border, currentColor); color: var(--panel-muted, inherit); }
  code, pre { font-family: ui-monospace, monospace; font-size: 0.92em; }
  pre { padding: 0.6em 0.8em; overflow-x: auto; border-radius: 4px; background: color-mix(in srgb, currentColor 7%, transparent); }
  hr { border: 0; border-top: 1px solid var(--panel-border, currentColor); }
  table { border-collapse: collapse; margin: 0 0 0.6em; }
  th, td { border: 1px solid var(--panel-border, currentColor); padding: 4px 8px; vertical-align: top; text-align: start; }
  caption { caption-side: top; padding-bottom: 4px; color: var(--panel-muted, inherit); }
`)

type Sanitizing = ShadowRoot & { setHTML?: (html: string, options: { sanitizer: { removeElements: string[] } }) => void }

function render(html: string) {
  const element = host.value
  if (!element) return
  const root = (element.shadowRoot ?? element.attachShadow({ mode: 'open' })) as Sanitizing
  root.adoptedStyleSheets = [sheet] // a sheet, not a <style>: `setHTML` would drop that
  // Removing nothing keeps the server's markup whole: the browser's default list would drop `class` and `style`,
  // and `setHTML` drops what can run (scripts, `on…` handlers) whatever the list says.
  if (root.setHTML) root.setHTML(html, { sanitizer: { removeElements: [] } })
  else root.innerHTML = html
}

onMounted(() => render(props.html))
watch(() => props.html, render)
</script>

<template>
  <div ref="host" data-part="html"></div>
</template>
