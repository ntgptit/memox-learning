import type { Logger } from '@/shared/logging/logger'

import { nativePush, type NativePushApi, type PushPermission } from '../capacitor/push-notifications'
import { getSupabaseClient } from '../supabase/client'

import { webPush, type WebPushApi } from './web-push'

export type PushState = PushPermission | 'on'

export interface PushRegistration {
  state(): Promise<PushState>
  enable(): Promise<PushState>
  disable(): Promise<void>
}

type Rpc = (name: string, args: Record<string, unknown>) => Promise<void>

export interface PushRegistrationDeps {
  native: NativePushApi
  web: WebPushApi
  rpc: Rpc
}

const KIND_FCM = 'android_fcm'
const KIND_WEB = 'web_push'

export function createPushRegistration({ native, web, rpc }: PushRegistrationDeps): PushRegistration {
  const device = native.available ? { kind: KIND_FCM, api: native } : { kind: KIND_WEB, api: web }

  return {
    async state() {
      if (!device.api.available) return 'unavailable'
      return device.api.permission()
    },
    async enable() {
      if (!device.api.available) return 'unavailable'
      let permission = await device.api.permission()
      if (permission === 'prompt') permission = await device.api.requestPermission()
      if (permission !== 'granted') return permission
      if (native.available) {
        await rpc('fc_notifications_register_push_device', { p_kind: KIND_FCM, p_token: await native.register(), p_keys: null })
      } else {
        const { endpoint, keys } = await web.subscribe()
        await rpc('fc_notifications_register_push_device', { p_kind: KIND_WEB, p_token: endpoint, p_keys: keys })
      }
      return 'on'
    },
    async disable() {
      if (native.available) {
        const token = await native.register()
        try {
          await rpc('fc_notifications_unregister_push_device', { p_kind: KIND_FCM, p_token: token })
        } finally {
          await native.unregister()
        }
        return
      }
      const endpoint = await web.unsubscribe()
      if (endpoint !== null) await rpc('fc_notifications_unregister_push_device', { p_kind: KIND_WEB, p_token: endpoint })
    },
  }
}

export const SIGN_OUT_PUSH_TIMEOUT_MS = 3_000

export async function disablePushWithin(registration: Pick<PushRegistration, 'disable'>, ms: number, logger: Pick<Logger, 'warn'>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), ms)
  })
  try {
    const outcome = await Promise.race([registration.disable().then(() => 'done' as const), timeout])
    if (outcome === 'timeout') logger.warn('removing this device from push took too long')
  } catch (error) {
    logger.warn('removing this device from push failed', error)
  } finally {
    clearTimeout(timer)
  }
}

const rpcOnSupabase: Rpc = async (name, args) => {
  const client = getSupabaseClient()
  if (client === null) throw new Error('Supabase is not configured')
  const { error } = await client.rpc(name, args)
  if (error !== null) throw error
}

export const pushRegistration: PushRegistration = createPushRegistration({ native: nativePush, web: webPush, rpc: rpcOnSupabase })
