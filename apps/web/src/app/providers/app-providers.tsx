import { MotionConfig } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { IntlProvider } from 'react-intl'

import { AuthProvider } from '@/features/auth'
import { DEFAULT_LOCALE, MESSAGES, type AppLocale } from '@/l10n/messages'
import { useDarkMode } from '@/shared/hooks/use-dark-mode'
import { applyTextSize } from '@/shared/lib/text-size'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { PreferencesBridge } from './preferences-bridge'
import { AppSyncProvider } from './sync-provider'
import { DeviceLogAttach } from './device-log-attach'
import { SyncWatchdog } from './sync-watchdog'

function ThemeSync() {
  const textSize = useAppearanceStore((state) => state.textSize)
  const dark = useDarkMode()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    applyTextSize(document.documentElement, textSize)
  }, [textSize])

  return null
}

function LangSync({ locale }: { locale: AppLocale }) {
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return null
}

interface AppProvidersProps {
  children: ReactNode
  locale?: AppLocale
}

export function AppProviders({ children, locale: fixedLocale }: AppProvidersProps) {
  const storedLocale = useAppearanceStore((state) => state.locale)
  const locale = fixedLocale ?? storedLocale
  return (
    <IntlProvider locale={locale} defaultLocale={DEFAULT_LOCALE} messages={MESSAGES[locale]}>
      <MotionConfig reducedMotion="user">
        <ThemeSync />
        <LangSync locale={locale} />
        <AuthProvider>
          <AppSyncProvider>
            <PreferencesBridge />
            <DeviceLogAttach />
            <SyncWatchdog />
            {children}
          </AppSyncProvider>
        </AuthProvider>
      </MotionConfig>
    </IntlProvider>
  )
}
