import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'
import { DataTableRowFacts, DataTableRowView } from '@/shared/ui'

import type { ExamSummary } from '../data/exam-builder-admin'

import { ExamStateText } from './exams-view'

const KIND_LABEL = { test: 'admin.exams.kind.test', practice: 'admin.exams.kind.practice' } as const

export function ExamFacts({ exam, onClose }: { exam: ExamSummary | null; onClose: () => void }) {
  const t = useT()
  const { formatDate } = useIntl()
  return (
    <DataTableRowView open={exam !== null} onOpenChange={(open) => !open && onClose()} title={exam?.title ?? ''} description={exam?.code}>
      {exam === null ? null : (
        <DataTableRowFacts
          items={[
            { label: t('admin.exams.stateFilter'), value: <ExamStateText exam={exam} /> },
            { label: t('admin.exams.kind.label'), value: t(KIND_LABEL[exam.kind]) },
            { label: t('admin.exams.formatHeading'), value: exam.formatName },
            { label: t('admin.exams.groupsHeading'), value: exam.groupCount },
            { label: t('admin.exams.versionsHeading'), value: exam.versionCount },
            { label: t('admin.exams.updatedHeading'), value: formatDate(exam.updatedAt, { dateStyle: 'medium', timeStyle: 'short' }) },
            ...(exam.deletedAt === null ? [] : [{ label: t('admin.exams.deletedHeading'), value: formatDate(exam.deletedAt, { dateStyle: 'medium', timeStyle: 'short' }) }]),
          ]}
        />
      )}
    </DataTableRowView>
  )
}

