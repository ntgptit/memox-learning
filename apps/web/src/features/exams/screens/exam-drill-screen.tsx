import { useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { stepAudio } from '../domain/exam-model'
import type { WrongDrillScope } from '../domain/wrong-drill'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useExamRoutes } from '../hooks/use-exam-routes'
import { useMediaRead } from '../hooks/use-media-urls'
import { useWrongDrill } from '../hooks/use-wrong-drill'
import { ExamDrillView } from '../ui/exam-drill-view'
import { ExamMediaProvider } from '../ui/exam-picture'

export function ExamDrillScreen({ attemptId }: { attemptId: string }) {
  const online = useOnlineStatus()
  const routes = useExamRoutes()
  const { preferences } = useExamPreferences()
  const [scope, setScope] = useState<WrongDrillScope>('wrong_and_unanswered')
  const drill = useWrongDrill(attemptId, scope)
  const media = useMediaRead(drill.result?.groups ?? null, { trial: drill.result?.attempt.trial === true })
  const audio = drill.current === null ? null : stepAudio(drill.current.step)

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <ExamDrillView
        status={drill.status}
        online={online}
        onRetry={drill.reload}
        title={drill.result?.exam.title ?? ''}
        toResult={routes.result(attemptId)}
        scope={scope}
        onScopeChange={setScope}
        steps={drill.steps}
        index={drill.index}
        current={drill.current}
        answers={drill.answers}
        summary={drill.summary}
        mediaUrls={media.urls}
        audio={
          audio === null
            ? null
            : {
                mediaId: audio.media.id,
                src: media.urls[audio.media.id],
                startSeconds: audio.startSeconds,
                rate: preferences.audioRate,
                unavailable: media.status !== 'loading',
                onRetry: media.retry,
              }
        }
        onGoTo={drill.goTo}
        onSelect={drill.select}
        onCheck={drill.check}
        onReset={drill.reset}
      />
    </ExamMediaProvider>
  )
}
