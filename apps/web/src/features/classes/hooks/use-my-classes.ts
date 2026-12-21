import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { listMyClasses } from '../data/class-rpc'

export function useMyClasses() {
  return useServerRead(listMyClasses, 'the learner classes')
}
