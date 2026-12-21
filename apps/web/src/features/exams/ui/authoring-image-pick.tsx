import { ImageIcon } from 'lucide-react'
import { useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { MediaRef } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

export interface ImageMatchSummary {
  matched: number
  empty: number
  unmatched: number
}

export function ImagesSummary({ summary, total, files }: { summary: ImageMatchSummary; total: number; files: number }) {
  const t = useT()
  const all = summary.empty === 0 && summary.unmatched === 0 && files > 0
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground">
      <Badge variant="outline">{t('admin.exams.images.summary.matched', { done: summary.matched, total })}</Badge>
      {summary.empty > 0 ? <Badge variant="secondary">{t('admin.exams.images.summary.empty', { count: summary.empty })}</Badge> : null}
      {summary.unmatched > 0 ? <span>{t('admin.exams.images.summary.unmatched', { count: summary.unmatched })}</span> : null}
      {all ? <span>{t('admin.exams.images.summary.all')}</span> : null}
    </p>
  )
}

function Thumb({ src, className }: { src: string | null; className: string }) {
  if (src === null) return <ImageIcon aria-hidden="true" className="size-5 text-muted-foreground" />
  return <img src={src} alt="" className={cn('rounded-md object-contain', className)} />
}

export interface ImagePickProps {
  name: string
  files: readonly MediaRef[]
  previews: readonly string[]
  value: number | undefined
  onPick: (file: number | null) => void
}

export function ImagePick({ name, files, previews, value, onPick }: ImagePickProps) {
  const t = useT()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [open, setOpen] = useState(false)
  const pick = (file: number | null) => {
    onPick(file)
    setOpen(false)
  }
  return (
    <>
      <Button variant="outline" size="icon-lg" aria-label={t('admin.exams.images.pickFor', { name })} onClick={() => setOpen(true)} className="shrink-0 overflow-hidden p-0">
        <Thumb src={value === undefined ? null : (previews[value] ?? null)} className="size-full" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" initialFocus={titleRef} className="mx-auto max-w-4xl" closeLabel={t('common.close')}>
          <SheetHeader className="border-b pr-16">
            <SheetTitle ref={titleRef} tabIndex={-1}>{name}</SheetTitle>
            <SheetDescription>{t('admin.exams.images.pickHint')}</SheetDescription>
          </SheetHeader>
          <SheetBody className="min-h-0 py-5">
            {files.length === 0 ? (
              <p className="type-body text-muted-foreground">{t('admin.exams.images.noneYet')}</p>
            ) : (
              <ul aria-label={t('admin.exams.images.uploaded')} className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
                {files.map((file, index) => (
                  <li key={file.id}>
                    <Button variant={value === index ? 'secondary' : 'ghost'} aria-label={file.name} aria-pressed={value === index} onClick={() => pick(index)} className="h-auto w-full flex-col gap-1.5 p-2">
                      <Thumb src={previews[index] ?? null} className="aspect-4/3 w-full" />
                      <span className="w-full truncate type-meta">{file.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </SheetBody>
          <SheetFooter className="border-t sm:items-end">
            <Button variant="outline" onClick={() => pick(null)}>
              {t('admin.exams.images.clear')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
