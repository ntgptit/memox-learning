import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { createLocalReads } from '../data/exam-local-reads'
import { useMistakeVault } from '../hooks/use-mistake-vault'
import { ExamMistakesView } from '../ui/exam-mistakes-view'

const VERSION_TABLES = ['exam_versions', 'exam_version_index'] as const

interface VersionLabels {
  examIdByVersion: Record<string, string>
  questionLabels: Record<string, { examTitle: string; number: number }>
}

async function readVersionLabels(db: LocalDatabase): Promise<VersionLabels> {
  const reads = createLocalReads(db)
  const labels: VersionLabels = { examIdByVersion: {}, questionLabels: {} }
  for (const version of await reads.versions()) {
    labels.examIdByVersion[version.id] = version.examId
    for (const question of await reads.index(version.id)) {
      labels.questionLabels[`${version.id}:${question.ref}`] = { examTitle: version.exam.title, number: question.number }
    }
  }
  return labels
}

export function ExamMistakesScreen() {
  const database = useLocalDatabase()
  const online = useOnlineStatus()
  const vault = useMistakeVault()
  const labelsRead = useLiveRead(database, readVersionLabels, VERSION_TABLES, 500, 'mistake-versions')
  const labels = labelsRead.status === 'ready' ? labelsRead.data : undefined

  return (
    <ExamMistakesView
      status={vault.status}
      online={online}
      onRetry={() => window.location.reload()}
      entries={vault.entries}
      summary={vault.summary}
      examIdByVersion={labels?.examIdByVersion}
      questionLabels={labels?.questionLabels}
      onReview={vault.review}
      onRemove={vault.remove}
    />
  )
}
