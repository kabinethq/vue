# @kabinet/vue

The kabinet panel: a schema-driven admin UI on Vue 3.6 Vapor. It talks to any kabinet backend
(Rust, PHP, Go) over the JSON protocol under `/kabinet` (or `base`); the server sends schema and data, never HTML.

```ts
import '@kabinet/vue/style.css'
import { createKabinet, RelationshipSelect, Select } from '@kabinet/vue'

createKabinet({ components: { Select, RelationshipSelect } }).mount('#app')
```

- `createKabinet({ base, components, overrides, realtime })` — `base`: where the backend mounts the API
  (`/kabinet`); `components`: names a schema may use; `overrides`: replace a built-in (`TextInput: MyTextInput`),
  last wins; `realtime`: clients of realtime transports (`@kabinet/realtime-pusher`, `@kabinet/realtime-centrifugo`)
  — without the one the bootstrap names, notifications are polled. `.mount(target)` returns the Vapor app; a `426` from the
  server swaps it for a "reload the page" screen.
- `useComponent(name)`, `FieldKeyKey` — for custom components that resolve other components or need their field key.
- `Select`, `RelationshipSelect` — standard schema components, registered by the app like its own.
- `Dialog`, `ConfirmButton`, `Popover`, `DropdownMenu`, `MenuItem`, `Tabs`, `Checkbox`, `Switch`, `Progress` — the
  panel's own building blocks (Reka UI in the panel's look), for custom components and pages; the panel uses them
  itself (`src/ui/`).
- `user`, `revisions`, `FormRecordKey` — the panel's reactive state, for custom components and pages. The client
  itself (`api`, its errors, the `Protocol` types, `RealtimeTransport`) is `@kabinet/api`, which the panel is
  built on.
- `@kabinet/vue/style.css` — the panel's styles in `@layer`, themed by `--panel-*` tokens and
  `data-part` / `data-state`. Unlayered app CSS overrides them without a rebuild.

The app's server must proxy (or serve) `base` and, if the realtime auth endpoint is there, `/broadcasting` from the
same origin.

## Source export, no library build

The package exports its `.ts` / `.vue` sources; the app's Vite with `@vitejs/plugin-vue` compiles them.
Vapor output calls runtime helpers of the exact Vue version that compiled it, and Vue 3.6 is still an RC:
compiling in the app keeps compiler and runtime in step, and needs no lib-mode build or declaration step.
`pnpm build` here only type-checks (`vue-tsc --noEmit`). The app needs `resolve.dedupe: ['vue']`
(one Vue for the app, the panel and Reka UI).

`"private": true`: not published.

## License

TBD.
