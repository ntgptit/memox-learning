import { listCoinPlans, type AdminCoinPlan } from '../data/coin-admin'
import { useServerRead, type ServerRead } from '@/infrastructure/supabase/use-server-read'

export function useCoinPlans(): { state: ServerRead<readonly AdminCoinPlan[]>; reload: () => void } {
  return useServerRead(listCoinPlans, 'the Premium plans')
}
