import { LayersIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import type { ExamEditor } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

export function NoGroup({ editor }: { editor: ExamEditor }) {
  const t = useT()
  return (
    <SectionSurface radius="lg" className="p-5 md:p-8">
      <Empty className="p-0 text-wrap md:p-0">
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
    </SectionSurface>
  )
}
