import { useT } from '@/shared/hooks/use-t'

import type { ExamFrame } from '../domain/exam-frame'

export function ExamFrameDetail({ frame, id }: { frame: ExamFrame; id: string }) {
  const t = useT()
  const rows = [
    { term: t('admin.exams.frames.detail.points'), value: frame.points === null ? t('admin.exams.frames.detail.noPoints') : frame.points.join(' · ') },
    { term: t('admin.exams.frames.detail.bands'), value: frame.bands.map((band) => t('admin.exams.frames.detail.bandRow', { level: band.level, min: band.minTotal })).join(' · ') },
    { term: t('admin.exams.frames.detail.effectiveFrom'), value: frame.effectiveFrom ?? t('admin.exams.frames.detail.noDate') },
    { term: t('admin.exams.frames.detail.note'), value: frame.regulationNote === '' ? t('admin.exams.frames.detail.noNote') : frame.regulationNote },
  ]
  return (
    <dl id={id} className="flex min-w-0 basis-full flex-col gap-3 border-t border-border pt-4">
      {rows.map((row) => (
        <div key={row.term} className="flex min-w-0 flex-col gap-1">
          <dt className="type-label text-muted-foreground">{row.term}</dt>
          <dd className="type-body break-words text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
