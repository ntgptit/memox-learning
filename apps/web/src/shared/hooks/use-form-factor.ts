import { useMediaQuery } from '@/shared/hooks/use-media-query'

export type FormFactor = 'mobile' | 'desktop'

export const DESKTOP_QUERY = '(min-width: 48rem)'

export const DESKTOP_PAGE_QUERY = '(min-width: 64rem)'

export function useFormFactor(scope: 'shell' | 'page' = 'shell'): FormFactor {
  return useMediaQuery(scope === 'page' ? DESKTOP_PAGE_QUERY : DESKTOP_QUERY) ? 'desktop' : 'mobile'
}
