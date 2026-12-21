import { LayersIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import type { ExamEditor } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'

import { EXAM_BENTO_CARD } from './exam-blocks'

export function NoGroup({ editor }: { editor: ExamEditor }) {
  const t = useT()
  return (
    <div className={EXAM_BENTO_CARD}>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LayersIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t('admin.exams.author.empty')}</EmptyTitle>
          <EmptyDescription>{t('admin.exams.author.emptyHint')}</EmptyDescription>
        </EmptyHeader>
        {editor.draft ? (
          <EmptyContent>
            <Button onClick={editor.addGroup}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.exams.author.group.add')}
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  )
}
