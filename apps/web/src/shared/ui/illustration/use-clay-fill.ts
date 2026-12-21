import { createContext, use } from 'react'

import type { ClayTone } from './clay-colours'

export const ClayIdContext = createContext('clay-')

export function useClayFill(): (tone: ClayTone) => string {
  const id = use(ClayIdContext)
  return (tone) => `url(#${id}${tone})`
}
