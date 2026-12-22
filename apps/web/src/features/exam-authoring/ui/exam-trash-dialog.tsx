import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import type { ExamSummary } from '../data/exam-builder-admin'
import { whyNotDeletable } from '../domain/exam-table'

const NAMED = 3

export interface ExamTrashDialogProps {
  asking: { kind: 'delete' | 'restore'; exams: readonly ExamSummary[] } | null
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ExamTrashDialog({ asking, busy, onClose, onConfirm }: ExamTrashDialogProps) {
  const t = useT()
  const { formatList } = useIntl()
  const exams = asking?.exams ?? []
  const count = exams.length
  const deleting = asking?.kind !== 'restore'
  const live = deleting ? exams.filter((exam) => whyNotDeletable(exam) === 'live').length : 0
  const named = exams.slice(0, NAMED).map((exam) => exam.title)
  const names = count > NAMED ? `${formatList(named, { type: 'unit' })} ${t('admin.exams.trash.more', { count: count - NAMED })}` : formatList(named)
  return (
    <ConfirmDialog
      open={asking !== null}
      onOpenChange={(open) => !open && !busy && onClose()}
      title={t(deleting ? 'admin.exams.trash.deleteTitle' : 'admin.exams.trash.restoreTitle', { count })}
      description={t(deleting ? 'admin.exams.trash.deleteBody' : 'admin.exams.trash.restoreBody')}
      confirmLabel={t(deleting ? 'admin.exams.trash.deleteConfirm' : 'admin.exams.trash.restoreConfirm', { count })}
      cancelLabel={t('common.cancel')}
      destructive={deleting}
      pending={busy}
      onConfirm={onConfirm}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <p data-free-name="" className="min-w-0 text-pretty break-words type-body text-foreground">
          {names}
        </p>
        {live === 0 ? null : <p className="type-meta text-muted-foreground">{t('admin.exams.trash.liveSkipped', { count: live })}</p>}
      </div>
    </ConfirmDialog>
  )
}
