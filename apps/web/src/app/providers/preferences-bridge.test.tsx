import { PowerSyncContext } from '@powersync/react'
import { waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { savePreference } from '@/features/preferences/data/preferences-repository'
import { DEFAULT_LOCALE } from '@/l10n/messages'
import { readAppearanceCache } from '@/shared/lib/appearance-cache'
import { DEFAULT_APP_THEME } from '@/shared/lib/app-theme'
import { DEFAULT_TEXT_SIZE } from '@/shared/lib/text-size'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { LiveSqliteTestDatabase } from '../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../tests/local-schema'
import { renderWithIntl } from '../../../tests/render'

import { PreferencesBridge } from './preferences-bridge'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('PreferencesBridge', () => {
  afterEach(() => useAppearanceStore.setState({ theme: 'system', appTheme: DEFAULT_APP_THEME, locale: DEFAULT_LOCALE, textSize: DEFAULT_TEXT_SIZE }))

  it('applies stored preferences, and later changes (another device, via sync) as they arrive', async () => {
    const database = new LiveSqliteTestDatabase(localSchemaSql())
    await savePreference(database, OWNER, 'appearance.theme', 'dark')
    renderWithIntl(
      <PowerSyncContext.Provider value={database as never}>
        <PreferencesBridge />
      </PowerSyncContext.Provider>,
    )
    await waitFor(() => expect(useAppearanceStore.getState().theme).toBe('dark'))

    await savePreference(database, OWNER, 'ui.locale', 'en')
    await waitFor(() => expect(useAppearanceStore.getState().locale).toBe('en'))
    await savePreference(database, OWNER, 'appearance.text_size', 'lg')
    await waitFor(() => expect(useAppearanceStore.getState().textSize).toBe('lg'))
    await savePreference(database, OWNER, 'appearance.app_theme', 'studybloom-terracotta')
    await waitFor(() => expect(useAppearanceStore.getState().appTheme).toBe('studybloom-terracotta'))
    expect(readAppearanceCache()).toEqual({ theme: 'dark', appTheme: 'studybloom-terracotta', locale: 'en', textSize: 'lg' })
  })
})
