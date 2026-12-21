import { useMemo, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { stepAudio, type Skill } from '../domain/exam-model'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useMediaRead } from '../hooks/use-media-urls'
import { useMicroSprint } from '../hooks/use-micro-sprint'
import { useMistakeVault } from '../hooks/use-mistake-vault'
import { ExamSprintView } from '../ui/exam-sprint-view'
import { ExamMediaProvider } from '../ui/exam-picture'

export interface ExamSprintScreenProps {
  initialSkill?: Skill | null
  focusInstruction?: string | null
  versionId?: string | null
  questionRef?: string | null
  refs?: string | null
  examId?: string | null
  title?: string | null
}

function parseRefsCsv(refs: string | null): readonly string[] {
  if (refs === null || refs.trim() === '') return []
  return refs
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

export function ExamSprintScreen({
  initialSkill = null,
  focusInstruction = null,
  versionId = null,
  questionRef = null,
  refs = null,
  examId = null,
  title = null,
}: ExamSprintScreenProps) {
  const online = useOnlineStatus()
  const { preferences } = useExamPreferences()
  const [skill, setSkill] = useState<Skill | null>(initialSkill)
  const parsedRefs = useMemo(() => parseRefsCsv(refs), [refs])
  const sprint = useMicroSprint({ skill, prioritizeMistakes: true, focusInstruction, versionId, questionRef, refs: parsedRefs })
  const vault = useMistakeVault()
  const groups = useMemo(() => sprint.steps.map((item) => item.step.group), [sprint.steps])
  const media = useMediaRead(groups.length === 0 ? null : groups)
  const audio = sprint.current === null ? null : stepAudio(sprint.current.step)
  const mistakeBoxes = useMemo(() => {
    const map: Record<string, number> = {}
    for (const entry of vault.entries) map[entry.id] = entry.box
    return map
  }, [vault.entries])

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <ExamSprintView
        status={sprint.status}
        online={online}
        onRetry={sprint.reload}
        targetMissing={sprint.targetMissing}
        targetExamId={examId}
        customTitle={title}
        skillLocked={parsedRefs.length > 0 || questionRef !== null}
        skill={skill}
        onSkillChange={setSkill}
        steps={sprint.steps}
        index={sprint.index}
        current={sprint.current}
        answers={sprint.answers}
        summary={sprint.summary}
        mistakeBoxes={mistakeBoxes}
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
        onGoTo={sprint.goTo}
        onSelect={sprint.select}
        onCheck={sprint.check}
        onReload={sprint.reload}
      />
    </ExamMediaProvider>
  )
}
