import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import { getOrganization } from '../data/org-admin'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export function useOrganization(orgId: string) {
  const read = useCallback((client: SupabaseClient) => getOrganization(client, orgId), [orgId])
  return useServerRead(read, 'the organization')
}
