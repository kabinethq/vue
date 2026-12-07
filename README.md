# @kabinet/vue

The [kabinet](https://kabinethq.com) panel: a schema-driven admin UI on Vue 3.6 Vapor. It works with any kabinet
backend (Laravel PHP, Symfony, Rust, Go) over the JSON protocol: the server sends schema and data, never HTML,
and you customize everything in Vue and CSS.

## Requirements

- Vue `3.6.0-rc.18` (exact: see below)
- Vite with `@vitejs/plugin-vue`

## Install

```sh
npm install @kabinet/vue vue@3.6.0-rc.18
npm install -D vite @vitejs/plugin-vue
```

## Quick start

```ts
// main.ts
import '@kabinet/vue/style.css'
import { createKabinet, MorphToSelect, RelationshipSelect, Select } from '@kabinet/vue'

createKabinet({ components: { Select, RelationshipSelect, MorphToSelect } }).mount('#app')
```

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const backend = process.env.KABINET_BACKEND ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [vue()],
  resolve: { dedupe: ['vue'] },   // one Vue for the app, the panel and Reka UI
  server: { proxy: { '/kabinet': backend, '/broadcasting': backend } },
})
```

The panel calls the API under `/kabinet` on its own origin; if the backend mounts it elsewhere, pass
`createKabinet({ base: '/admin/api' })`. Other options: `components` (names a schema may use), `overrides`
(replace a built-in, such as `TextInput`), `realtime` (transport clients; without one the panel polls),
`icons`, `plugins`, `themes`, `loginNote`.

Styles live in `@layer` and are themed by `--panel-*` tokens and `data-part` / `data-state` attributes, so the
app's unlayered CSS overrides them without a rebuild.

## Source export, no library build

The package ships its `.ts` and `.vue` sources, and the app's Vite compiles them. Vapor output calls runtime
helpers of the exact Vue version that compiled it, and Vue 3.6 is still a release candidate: compiling in the
app keeps compiler and runtime in step. That is also why the app needs `resolve.dedupe: ['vue']`.

## Learn more

- Frontend guide (custom components, pages, styling, themes, plugins): https://kabinethq.com/guide/frontend
- Live demo: https://demo.kabinethq.com
- [`@kabinet/api`](https://www.npmjs.com/package/@kabinet/api): the client the panel is built on

## License

MIT
