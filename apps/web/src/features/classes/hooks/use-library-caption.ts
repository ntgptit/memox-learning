import type { SupabaseClient } from '@supabase/supabase-js'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useT } from '@/shared/hooks/use-t'

import { listMyExams } from '../data/my-content-rpc'

async function readDrafts(client: SupabaseClient): Promise<number> {
  return (await listMyExams(client)).filter((exam) => exam.archivedAt === null).length
}

export function useLibraryCaption(): string {
  const t = useT()
  const { state } = useServerRead(readDrafts, 'the teaching library')
  if (state.status === 'error') return t('class.library.offline')
  if (state.status !== 'ready') return ''
  return state.value === 0 ? t('class.library.examsNone') : t('class.library.examsCount', { count: state.value })
}
