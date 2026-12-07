import type { InjectionKey } from 'vue'
import type { RealtimeTransport } from '@kabinet/api'

export const RealtimeKey: InjectionKey<RealtimeTransport[]> = Symbol('realtime')
