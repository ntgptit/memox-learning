import { SRS_LEARNED_POSITION, SRS_NEW_POSITION } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'

export function useBoxName(): (position: number) => string {
  const t = useT()
  return (position) => (position === SRS_NEW_POSITION ? t('study.ladder.new') : position === SRS_LEARNED_POSITION ? t('study.ladder.learned') : t('study.ladder.box', { box: position }))
}
