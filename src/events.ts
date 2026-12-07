// The panel's event bus: an action's `event` effect lands here, for custom components; the standard UI
// ignores it. A handler registered during a component's setup goes away with the component.
import { getCurrentScope, onScopeDispose } from 'vue'

export type PanelEventHandler = (payload: object | undefined) => void

const handlers = new Map<string, Set<PanelEventHandler>>()

function on(name: string, handler: PanelEventHandler) {
  if (!handlers.has(name)) handlers.set(name, new Set())
  handlers.get(name)!.add(handler)
  const off = () => handlers.get(name)?.delete(handler)
  if (getCurrentScope()) onScopeDispose(off)
  return off
}

function emit(name: string, payload?: object) {
  for (const handler of handlers.get(name) ?? []) handler(payload)
}

export const usePanelEvents = () => ({ on, emit })
