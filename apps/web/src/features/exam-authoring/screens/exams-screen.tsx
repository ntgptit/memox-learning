import { useCallback, useState } from 'react'

import { usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import type { ExamSummary } from '../data/exam-builder-admin'
import { listExamsPage } from '../data/exam-list-admin'
import { EXAMS_TABLE } from '../domain/exam-table'
import { useExamTrash } from '../hooks/use-exam-trash'
import { ExamTrashDialog } from '../ui/exam-trash-dialog'
import { ExamFacts } from '../ui/exam-facts-dialog'
import { ExamsView } from '../ui/exams-view'

import { NewExamFlow } from './new-exam-flow'

const log = createLogger('admin-exams')

async function readExams(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return listExamsPage(client, state)
}

export function ExamsScreen({ onCreated }: { onCreated: (examId: string, write: boolean) => void }) {
  const canDelete = usePermission('exams.delete')
  const table = useAdminTable(EXAMS_TABLE, readExams, log)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [asking, setAsking] = useState<{ kind: 'delete' | 'restore'; exams: readonly ExamSummary[] } | null>(null)
  const [viewing, setViewing] = useState<ExamSummary | null>(null)
  const [creating, setCreating] = useState(false)
  const tableReload = table.reload
  const reload = useCallback(() => {
    setSelected(new Set())
    tableReload()
  }, [tableReload])
  const { run, busy } = useExamTrash(reload)
  const changeQuery = (change: Partial<TableState>) => {
    setSelected(new Set())
    table.onQueryChange(change)
  }
  const clearQuery = () => {
    setSelected(new Set())
    table.onClear()
  }
  const confirm = () => {
    if (asking === null) return
    void run(asking.kind, asking.exams.map((exam) => exam.id)).then((done) => done && setAsking(null))
  }
  return (
    <ExamsView
      status={table.status}
      rows={table.rows}
      total={table.total}
      refreshing={table.refreshing}
      query={table.query}
      onQueryChange={changeQuery}
      onClear={clearQuery}
      onRetry={reload}
      onCreate={() => setCreating(true)}
      onView={setViewing}
      trash={
        canDelete
          ? {
              selected,
              onSelectedChange: setSelected,
              onDelete: (exams) => setAsking({ kind: 'delete', exams }),
              onRestore: (exams) => setAsking({ kind: 'restore', exams }),
            }
          : null
      }
      dialogs={
        <>
          <ExamFacts exam={viewing} onClose={() => setViewing(null)} />
          <ExamTrashDialog asking={asking} busy={busy} onClose={() => setAsking(null)} onConfirm={confirm} />
          {creating ? <NewExamFlow onClose={() => setCreating(false)} onCreated={onCreated} /> : null}
        </>
      }
    />
  )
}
