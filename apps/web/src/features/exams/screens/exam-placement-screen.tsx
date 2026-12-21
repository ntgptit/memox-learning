import { useCallback, useMemo, useState } from 'react'

import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { createLocalReads } from '../data/exam-local-reads'
import type { PlacementScale } from '../domain/adaptive-placement'
import { stepAudio } from '../domain/exam-model'
import { buildExamSkillGraph, type ExamSkillGraph } from '../domain/skill-graph'
import { useAdaptivePlacement } from '../hooks/use-adaptive-placement'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useMediaRead } from '../hooks/use-media-urls'
import { MICRO_SPRINT_TABLES } from '../hooks/use-micro-sprint'
import { useMistakeVault } from '../hooks/use-mistake-vault'
import { ExamPlacementView } from '../ui/exam-placement-view'
import { ExamMediaProvider } from '../ui/exam-picture'

interface PlacementFormatGroup {
  id: string
  formatCode: string
  delivery: string
  name: string
  scale: PlacementScale | null
  versionIds: string[]
}

const FORMAT_TABLES = [...MICRO_SPRINT_TABLES, 'exam_scoring_bands'] as const
const NO_FORMATS: readonly PlacementFormatGroup[] = []

function maxScoreOf(sections: readonly Record<string, unknown>[]): number {
  return sections.reduce((sum, section) => {
    const raw = section.max_score
    return sum + (typeof raw === 'number' && Number.isFinite(raw) ? raw : 0)
  }, 0)
}

function scaleSignatureOf(scale: PlacementScale | null): string {
  if (scale === null) return 'unscaled'
  const sorted = [...scale.levelBands].toSorted((a, b) => a.level - b.level || a.minTotal - b.minTotal)
  return `${scale.maxScore}:${sorted.map((band) => `${band.level}=${band.minTotal}`).join(',')}`
}

function formatOptionLabel(group: PlacementFormatGroup, sharedCode: boolean): string {
  if (!sharedCode) return group.name
  const details: string[] = []
  if (group.delivery !== '') details.push(group.delivery.toUpperCase())
  if (group.scale !== null) details.push(String(group.scale.maxScore))
  return details.length === 0 ? group.name : `${group.name} (${details.join(' · ')})`
}

export function ExamPlacementScreen() {
  const database = useLocalDatabase()
  const online = useOnlineStatus()
  const { preferences } = useExamPreferences()
  const [chosenFormatId, setChosenFormatId] = useState<string | null | undefined>(undefined)

  const readFormats = useCallback(async (db: LocalDatabase): Promise<PlacementFormatGroup[]> => {
    const reads = createLocalReads(db)
    const [versions, downloaded, bands] = await Promise.all([reads.versions(), reads.downloaded(), reads.bands()])
    const bandsByScale = new Map<string, Array<{ level: number; minTotal: number }>>()
    for (const band of bands) {
      const list = bandsByScale.get(band.scaleId) ?? []
      list.push({ level: band.level, minTotal: band.minTotal })
      bandsByScale.set(band.scaleId, list)
    }
    const byFormat = new Map<string, PlacementFormatGroup>()
    const downloadedVersions = versions.filter((version) => downloaded.has(version.id)).toSorted((a, b) => a.id.localeCompare(b.id))
    for (const version of downloadedVersions) {
      const formatCode = version.format.code.trim() || version.format.name.trim()
      if (formatCode === '') continue
      const delivery = version.format.delivery.trim()
      const formatName = version.format.name.trim() || formatCode
      const levelBands = [...(bandsByScale.get(version.scaleId) ?? [])].toSorted((a, b) => a.level - b.level || a.minTotal - b.minTotal)
      const maxScore = maxScoreOf(version.sections)
      const scale: PlacementScale | null = levelBands.length > 0 && maxScore > 0 ? { levelBands, maxScore } : null
      const groupId = `${formatCode}|${delivery}|${scaleSignatureOf(scale)}`
      const existing = byFormat.get(groupId)
      if (existing === undefined) {
        byFormat.set(groupId, { id: groupId, formatCode, delivery, name: formatName, scale, versionIds: [version.id] })
      } else {
        existing.versionIds.push(version.id)
      }
    }
    return [...byFormat.values()]
  }, [])

  const formatsRead = useLiveRead(database, readFormats, FORMAT_TABLES, 500, 'placement-formats')
  const formatGroups = formatsRead.status === 'ready' ? formatsRead.data : NO_FORMATS
  const defaultFormatId = useMemo(() => formatGroups.find((group) => group.scale !== null)?.id ?? null, [formatGroups])
  const selectedFormatId =
    chosenFormatId === undefined
      ? defaultFormatId
      : chosenFormatId === null
        ? null
        : formatGroups.some((group) => group.id === chosenFormatId)
          ? chosenFormatId
          : defaultFormatId
  const selectedGroup = selectedFormatId === null ? null : (formatGroups.find((group) => group.id === selectedFormatId) ?? null)
  const selectedScale = selectedGroup?.scale ?? null
  const selectedVersionIds = selectedGroup?.versionIds ?? null

  const placement = useAdaptivePlacement(selectedScale, selectedVersionIds)
  const { current, responses } = placement
  const vault = useMistakeVault()
  const groups = useMemo(() => (current === null ? [] : [current.step.group]), [current])
  const media = useMediaRead(groups.length === 0 ? null : groups)
  const audio = current === null ? null : stepAudio(current.step)

  const skillGraph = useMemo<ExamSkillGraph>(() => {
    const history =
      responses.length === 0
        ? []
        : [
            {
              submittedAt: '2026-01-01T00:00:00.000Z',
              questions: responses.map((response) => ({
                skill: response.skill,
                answered: true,
                correct: response.correct,
              })),
            },
          ]
    return buildExamSkillGraph(history, vault.entries, [])
  }, [responses, vault.entries])

  const formatOptions = useMemo(() => {
    const codeCounts = new Map<string, number>()
    for (const group of formatGroups) codeCounts.set(group.formatCode, (codeCounts.get(group.formatCode) ?? 0) + 1)
    return formatGroups.map((group) => ({
      id: group.id,
      name: formatOptionLabel(group, (codeCounts.get(group.formatCode) ?? 0) > 1),
      hasScale: group.scale !== null,
    }))
  }, [formatGroups])

  const viewStatus = formatsRead.status === 'loading' ? 'loading' : formatsRead.status === 'error' ? 'error' : placement.status

  return (
    <ExamMediaProvider status={media.status} retry={media.retry}>
      <ExamPlacementView
        status={viewStatus}
        online={online}
        onRetry={placement.restart}
        formats={formatOptions}
        selectedFormatId={selectedFormatId}
        hasScale={selectedScale !== null}
        onSelectFormat={setChosenFormatId}
        poolSize={placement.poolSize}
        answeredCount={placement.responses.length}
        current={placement.current}
        answer={placement.answer}
        report={placement.report}
        skillGraph={skillGraph}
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
        onSelect={placement.select}
        onCheck={placement.check}
        onNext={placement.next}
        onFinish={placement.finish}
        onRestart={placement.restart}
      />
    </ExamMediaProvider>
  )
}
