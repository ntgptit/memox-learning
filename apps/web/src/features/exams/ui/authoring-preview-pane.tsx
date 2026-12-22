import { EyeIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

import type { GroupPreview } from './authoring-group-panel'
import { ExamText } from './exam-text'

export interface AuthoringPreviewPaneProps {
  preview: GroupPreview | undefined
  mediaUrls: Readonly<Record<string, string>>
  label: string
}

const OPTION_CIRCLES = ['①', '②', '③', '④', '⑤'] as const

export function AuthoringPreviewPane({ preview, mediaUrls, label }: AuthoringPreviewPaneProps) {
  const t = useT()

  if (preview === undefined) return null

  const { group } = preview
  const imageUrl = group.media?.kind === 'image' ? mediaUrls[group.media.id] : undefined

  return (
    <SectionSurface slot="workbench-preview-surface" radius="lg" density="compact" className="flex flex-col gap-6 p-4">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="flex items-center gap-1.5 type-label text-foreground">
            <EyeIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
            {t('admin.exams.author.livePreview')}
          </h2>
          <p className="type-meta text-muted-foreground">{t('admin.exams.author.livePreviewHint')}</p>
        </div>
        <Badge variant="outline" className="shrink-0">{label}</Badge>
      </div>

      <div lang="ko" className="flex min-w-0 flex-col gap-3">
        {group.instruction !== '' ? (
          <p className="text-balance type-label break-keep text-foreground">
            <ExamText text={group.instruction} />
          </p>
        ) : null}

        {group.body !== '' ? (
          <div className="rounded-2xl border border-border bg-background p-3.5 type-body break-keep text-foreground">
            <ExamText text={group.body} />
          </div>
        ) : null}

        {imageUrl !== undefined ? (
          <img src={imageUrl} alt="" className="max-h-56 w-full rounded-xl border border-border object-contain bg-background" />
        ) : null}

        <ol className="flex flex-col gap-3">
          {group.questions.map((question) => {
            const qImage = question.media?.kind === 'image' ? mediaUrls[question.media.id] : undefined
            return (
              <li key={question.ref} className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-3">
                <div className="flex items-baseline gap-2">
                  <span className="shrink-0 type-label tabular-nums text-link">{question.number}.</span>
                  {question.prompt !== '' ? (
                    <span className="min-w-0 type-body break-keep text-foreground">
                      <ExamText text={question.prompt} />
                    </span>
                  ) : null}
                </div>
                {qImage !== undefined ? (
                  <img src={qImage} alt="" className="max-h-40 w-full rounded-lg border border-border object-contain" />
                ) : null}
                {question.type === 'mcq' && question.options.length > 0 ? (
                  <ol className="grid grid-cols-1 gap-1.5">
                    {question.options.map((option, idx) => {
                      const optImage = option.media?.kind === 'image' ? mediaUrls[option.media.id] : undefined
                      return (
                        <li key={option.position} className="flex items-start gap-2 rounded-xl border border-border px-2.5 py-1.5 type-meta text-foreground">
                          <span aria-hidden="true" className="shrink-0 text-muted-foreground">{OPTION_CIRCLES[idx] ?? `${option.position}.`}</span>
                          <span className="min-w-0 flex-1 break-keep">
                            {option.body !== '' ? <ExamText text={option.body} /> : null}
                            {optImage !== undefined ? (
                              <img src={optImage} alt="" className="mt-1 max-h-20 rounded-md object-contain" />
                            ) : null}
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                ) : null}
              </li>
            )
          })}
        </ol>
      </div>
    </SectionSurface>
  )
}
