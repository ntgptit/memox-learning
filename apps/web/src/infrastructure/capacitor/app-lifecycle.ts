import { App } from '@capacitor/app'

import { isNativeApp } from './platform'

export type Unsubscribe = () => void

const NOTHING: Unsubscribe = () => undefined

function subscribe(add: () => Promise<{ remove: () => Promise<void> }>): Unsubscribe {
  const handle = add()
  return () => {
    void handle.then((listener) => listener.remove())
  }
}

export const appLifecycle = {
  onActiveChange(listener: (active: boolean) => void): Unsubscribe {
    if (!isNativeApp) return NOTHING
    return subscribe(() => App.addListener('appStateChange', (state) => listener(state.isActive)))
  },

  onUrlOpen(listener: (url: string) => void): Unsubscribe {
    if (!isNativeApp) return NOTHING
    return subscribe(() => App.addListener('appUrlOpen', (event) => listener(event.url)))
  },

  async launchUrl(): Promise<string | null> {
    if (!isNativeApp) return null
    return (await App.getLaunchUrl())?.url ?? null
  },

  onBackButton(listener: () => void): Unsubscribe {
    if (!isNativeApp) return NOTHING
    return subscribe(() => App.addListener('backButton', () => listener()))
  },

  exit(): void {
    if (isNativeApp) void App.exitApp()
  },
}
