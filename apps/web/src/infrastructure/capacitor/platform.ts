import { Capacitor } from '@capacitor/core'

export type AppPlatform = 'web' | 'android' | 'ios'

export function platformFrom(name: string): AppPlatform {
  if (name === 'android' || name === 'ios') return name
  return 'web'
}

export const appPlatform: AppPlatform = platformFrom(Capacitor.getPlatform())

export const isNativeApp: boolean = appPlatform !== 'web'
