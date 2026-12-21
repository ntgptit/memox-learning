import { useT } from '@/shared/hooks/use-t'

import { SessionFrame } from './session-frame'
import { SessionEmpty } from './session-states'

export interface NoPairViewProps {
  kind: 'learn' | 'review'
  onExit: () => void
}

export function NoPairView({ kind, onExit }: NoPairViewProps) {
  const t = useT()
  return (
    <SessionFrame title={t(kind === 'learn' ? 'study.learn.titleRoot' : 'review.title')} exitLabel={t('study.exit')} onExit={onExit} progress={null}>
      <SessionEmpty
        title={t(kind === 'learn' ? 'study.noPair.learnTitle' : 'study.noPair.reviewTitle')}
        body={t('study.noPair.body')}
        emptyState={kind === 'learn' ? 'ST-C-LEARN-NO-PAIR-EMPTY' : 'ST-C-REVIEW-NO-PAIR-EMPTY'}
        action={{ label: t('study.noPair.action'), to: '/study/today' }}
      />
    </SessionFrame>
  )
}
