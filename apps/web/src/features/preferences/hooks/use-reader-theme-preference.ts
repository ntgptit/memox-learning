import type { PreferenceValues } from '../domain/preferences'
import { readerSurfaceOf, savedReaderTheme } from '../domain/reader-preference-values'
import { useReaderTheme, type ReaderThemeControls } from '@/shared/hooks/use-reader-theme'

import type { useSavePreference } from './use-preferences'

export function useReaderThemePreference(values: PreferenceValues | null, save: ReturnType<typeof useSavePreference>): ReaderThemeControls {
  return useReaderTheme({
    stored: values === null ? undefined : savedReaderTheme(values['story.reader.theme'], values['reader.surface']),
    save: (theme, onFailed) => {
      save('story.reader.theme', theme, onFailed)
      save('reader.surface', readerSurfaceOf(theme), onFailed)
    },
  })
}
