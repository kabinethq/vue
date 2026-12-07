import { reactive, shallowRef, type InjectionKey } from 'vue'
import { on, type Me, type Record } from '@kabinet/api'

// The client and the protocol's types live in @kabinet/api; below is the panel's reactive view of the client.
export * from '@kabinet/api'

/** Who is signed in: `undefined` until `api.me()` answers, `null` for nobody (the login screen). */
export const user = shallowRef<Me | null | undefined>(undefined)
on('user', (me) => (user.value = me))

/** The server speaks another major version of the protocol: the app gives way to a reload screen (index.ts). */
export const outdated = shallowRef(false)
on('outdated', () => (outdated.value = true))

/** Bumped per resource whenever its records change, so every table and form of it reloads, wherever it is on the page. */
export const revisions = reactive<{ [resource: string]: number }>({})
on('changed', (resource) => (revisions[resource] = (revisions[resource] ?? 0) + 1))

/** The record a form edits (`null`: a new one), for its file fields' upload and download URLs. */
export const FormRecordKey: InjectionKey<{ resource: string; record: Record | null }> = Symbol('form-record')
