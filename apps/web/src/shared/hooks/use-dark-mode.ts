import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { resolveDarkMode, useAppearanceStore } from '@/shared/stores/appearance-store'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function useDarkMode(): boolean {
  const theme = useAppearanceStore((state) => state.theme)
  const systemPrefersDark = useMediaQuery(DARK_QUERY)
  return resolveDarkMode(theme, systemPrefersDark)
}
