import { AndroidSettings, IOSSettings, NativeSettings } from 'capacitor-native-settings'

import { isNativeApp } from './platform'

export async function openNotificationSettings(): Promise<boolean> {
  if (!isNativeApp) return false
  const { status } = await NativeSettings.open({ optionAndroid: AndroidSettings.AppNotification, optionIOS: IOSSettings.AppNotification })
  return status
}
