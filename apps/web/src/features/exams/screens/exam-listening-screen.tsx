import { useCallback, useMemo, useState } from 'react'

import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { readDownloadedExamSources } from '../data/exam-sprint-sources'
import type { ExamGroup } from '../domain/exam-model'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useListeningIntensive } from '../hooks/use-listening-intensive'
import { useMediaRead } from '../hooks/use-media-urls'
import { MICRO_SPRINT_TABLES } from '../hooks/use-micro-sprint'
import { ExamListeningView } from '../ui/exam-listening-view'

interface ListeningClip {
  id: string
  title: string
  transcript: string
  group: ExamGroup
}

const NO_CLIPS: readonly ListeningClip[] = []

export function ExamListeningScreen() {
  const database = useLocalDatabase()
  const online = useOnlineStatus()
  const { preferences } = useExamPreferences()
  const [reloadKey, setReloadKey] = useState(0)
  const load = useCallback(async (db: LocalDatabase): Promise<ListeningClip[]> => {
    const sources = await readDownloadedExamSources(db)
    const clips: ListeningClip[] = []
    for (const source of sources) {
      for (const group of source.groups) {
        if (group.skill !== 'listening') continue
        const transcript = (source.transcripts[group.ref] ?? '').trim()
        if (transcript === '') continue
        const label = group.instruction.trim() !== '' ? group.instruction.trim() : group.ref
        clips.push({
          id: `${source.versionId}:${group.ref}`,
          title: `${source.examTitle} · ${label}`,
          transcript,
          group,
        })
      }
    }
    return clips
  }, [])
  const read = useLiveRead(database, load, MICRO_SPRINT_TABLES, 500, String(reloadKey))
  const clips = read.status === 'ready' ? read.data : NO_CLIPS
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const activeClip = clips.find((clip) => clip.id === selectedId) ?? clips[0] ?? null
  const groups = useMemo(() => (activeClip === null ? null : [activeClip.group]), [activeClip])
  const media = useMediaRead(groups)
  const lab = useListeningIntensive(activeClip?.transcript ?? '', 'medium', activeClip?.id ?? null)

  const status = read.status === 'loading' ? 'loading' : read.status === 'error' ? 'error' : clips.length === 0 ? 'empty' : 'ready'
  const audioId = activeClip?.group.media?.kind === 'audio' ? activeClip.group.media.id : null
  const audioStartSeconds = activeClip?.group.audioStartMs == null ? undefined : activeClip.group.audioStartMs / 1000

  return (
    <ExamListeningView
      status={status}
      online={online}
      onRetry={() => setReloadKey((prev) => prev + 1)}
      clips={clips.map((clip) => ({ id: clip.id, title: clip.title }))}
      selectedClipId={activeClip?.id ?? null}
      onSelectClip={setSelectedId}
      audio={
        audioId === null
          ? null
          : {
              mediaId: audioId,
              src: media.urls[audioId],
              startSeconds: audioStartSeconds,
              rate: preferences.audioRate,
              unavailable: media.status !== 'loading',
              onRetry: media.retry,
            }
      }
      mode={lab.mode}
      onModeChange={lab.setMode}
      difficulty={lab.difficulty}
      onDifficultyChange={lab.setDifficulty}
      lines={lab.lines}
      exercise={lab.exercise}
      answers={lab.answers}
      onAnswerChange={lab.setAnswer}
      grade={lab.grade}
      onCheck={() => {
        lab.check()
      }}
      onReset={lab.reset}
      shadowCounts={lab.shadowCounts}
      onMarkShadowed={(index) => lab.markShadowed(index)}
    />
  )
}
