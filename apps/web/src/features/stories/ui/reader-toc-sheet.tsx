import { CheckIcon, ListIcon, PlusIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, StoryBook } from '@/shared/ui'

import type { ReaderTocProps } from './reader-view-types'

export function ReaderTocButton({
  storyId,
  storyTitle,
  titleLang,
  inLibrary,
  onToggleLibrary,
  toc,
  onOpenChange,
}: {
  storyId: string
  storyTitle: string
  titleLang: string
  inLibrary: boolean
  onToggleLibrary: () => void
  toc: ReaderTocProps
  onOpenChange?: (open: boolean) => void
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const activeRef = useRef<HTMLAnchorElement>(null)

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      activeRef.current?.scrollIntoView({ block: 'center' })
    }, 50)
    return () => window.clearTimeout(timer)
  }, [open])

  return (
    <>
      <Button variant="quiet" size="icon" aria-label={t('story.reader.toc')} onClick={() => handleOpenChange(true)}>
        <ListIcon aria-hidden="true" />
      </Button>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent side="right" closeLabel={t('common.close')}>
          <SheetHeader className="gap-4 pb-4">
            <div className="flex items-start gap-3 border-b border-border pr-8 pb-4">
              <StoryBook
                title={storyTitle}
                titleLang={titleLang}
                level=""
                image={toc.coverUrl}
                illustration={{ key: toc.illustrationKey, seed: storyId }}
                size="s"
                className="h-24 w-17 shrink-0"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <SheetTitle lang={titleLang === '' ? undefined : titleLang} className="line-clamp-2 break-keep text-left">
                  {storyTitle}
                </SheetTitle>
                <p className="text-muted-foreground type-meta">
                  {t('story.catalogue.chapters', { count: toc.chapters.length })}
                </p>
                <Button variant={inLibrary ? 'secondary' : 'default'} size="sm" className="w-fit" disabled={toc.libraryBusy} onClick={onToggleLibrary}>
                  {inLibrary ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <PlusIcon data-icon="inline-start" aria-hidden="true" />}
                  {t(inLibrary ? 'story.badge.inLibrary' : 'story.library.add')}
                </Button>
              </div>
            </div>
          </SheetHeader>
          <SheetBody className="min-h-0 flex-1 p-0">
            <nav aria-label={t('story.reader.toc')} className="flex flex-col py-2">
              {toc.chapters.map((chapter) => {
                const current = chapter.id === toc.currentChapterId
                return (
                  <AppLink
                    key={chapter.id}
                    ref={current ? activeRef : undefined}
                    to="/stories/$storyId/chapters/$chapterId"
                    params={{ storyId, chapterId: chapter.id }}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => handleOpenChange(false)}
                    className={cn(
                      'flex min-h-11 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted',
                      current ? 'bg-accent text-accent-foreground' : 'text-foreground',
                    )}
                  >
                    <span className="w-7 shrink-0 tabular-nums text-muted-foreground type-label">{chapter.number}</span>
                    <span lang={titleLang === '' ? undefined : titleLang} className="min-w-0 flex-1 truncate type-body">
                      {chapter.title}
                    </span>
                    {current ? <span className="shrink-0 text-link type-meta">{t('story.chapter.current')}</span> : null}
                  </AppLink>
                )
              })}
            </nav>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  )
}
