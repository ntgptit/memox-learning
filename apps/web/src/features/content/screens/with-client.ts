import { getSupabaseClient } from '@/infrastructure/supabase/client'
import type { TablePage, TableState } from '@/shared/lib/table-state'

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>

export function withClient<Row>(read: (client: Client, state: TableState) => Promise<TablePage<Row>>) {
  return (state: TableState) => {
    const client = getSupabaseClient()
    if (client === null) return Promise.reject(new Error('no Supabase client'))
    return read(client, state)
  }
}
