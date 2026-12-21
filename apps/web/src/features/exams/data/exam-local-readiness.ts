import type { ScoringBand } from '../domain/exam-grading'
import type { HistoryEntry } from '../domain/local-exam-records'
import type { FormatRow, VersionContent } from '../domain/local-exam-rows'
import { readinessSelection, readinessWeakGroups, type ReadinessData } from '../domain/local-readiness'

export interface ReadinessReads {
  history: () => Promise<HistoryEntry[]>
  formats: () => Promise<FormatRow[]>
  bands: () => Promise<(ScoringBand & { scaleId: string })[]>
  content: (versionId: string) => Promise<VersionContent | null>
}

export async function readLocalReadiness(reads: ReadinessReads, formatIds: readonly string[]): Promise<Record<string, ReadinessData>> {
  const [history, formats, bands] = await Promise.all([reads.history(), reads.formats(), reads.bands()])
  const snapshots = new Map<string, VersionContent['snapshot'] | null>()
  const byFormat: Record<string, ReadinessData> = {}
  for (const formatId of formatIds) {
    const selection = readinessSelection(history, formats, formatId, bands)
    for (const entry of selection.entries) {
      if (!snapshots.has(entry.version.id)) snapshots.set(entry.version.id, (await reads.content(entry.version.id))?.snapshot ?? null)
    }
    byFormat[formatId] = { attempts: selection.attempts, levelBands: selection.levelBands, weakGroups: readinessWeakGroups(selection.entries, (versionId) => snapshots.get(versionId) ?? null) }
  }
  return byFormat
}
