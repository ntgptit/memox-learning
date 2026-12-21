import { useMediaQuery } from './use-media-query'

export const MOBILE_QUERY = '(width < 48rem)'

export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY)
}
