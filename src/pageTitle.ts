// What the screen is called: the screen says it (`usePageTitle`), the browser tab shows it. The latest still mounted
// wins — a record dialog over a page names the tab until it closes, then the page does again. Each screen has its
// own (its router's `title`): page tabs name a tab by it, and the browser tab shows the one in the address bar.
import { computed, onScopeDispose, watchEffect } from 'vue'
import { shownRouter, useRouter } from './router'

/** The page's own `<title>` (the app's name), after the screen's. */
export const app = document.title

watchEffect(() => {
  const screen = shownRouter.value.title.value
  document.title = screen ? `${screen} · ${app}` : app
})

/** Names the screen while the calling component is mounted; blank says nothing (still loading). `router`: the
 * screen's, for the component that sets one up (it can't inject what it provides). */
export function usePageTitle(title: () => string, { titles } = useRouter()) {
  const entry = computed(title)
  titles.push(entry)
  onScopeDispose(() => titles.splice(titles.indexOf(entry), 1))
}
