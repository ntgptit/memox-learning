import { useMemo } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { loadCatalogue } from '../data/catalogue-admin'
import type { Catalogue } from '../domain/catalogue'

export type CatalogueState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; catalogue: Catalogue }

export function useCatalogue(): { state: CatalogueState; reload: () => void } {
  const { state: raw, reload } = useServerRead(loadCatalogue, 'the catalogues')
  const state = useMemo<CatalogueState>(() => (raw.status === 'ready' ? { status: 'ready', catalogue: raw.value } : raw), [raw])
  return { state, reload }
}
