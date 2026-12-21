import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { IntlProvider } from 'react-intl'

import { DEFAULT_LOCALE, MESSAGES, type AppLocale } from '@/l10n/messages'

interface Options extends Omit<RenderOptions, 'wrapper'> {
  locale?: AppLocale
}

/** Render with the same Intl setup the app uses (Vietnamese by default). */
export function renderWithIntl(ui: ReactElement, { locale = DEFAULT_LOCALE, ...options }: Options = {}) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <IntlProvider locale={locale} defaultLocale={DEFAULT_LOCALE} messages={MESSAGES[locale]}>
        {children}
      </IntlProvider>
    )
  }
  return render(ui, { wrapper: Wrapper, ...options })
}
