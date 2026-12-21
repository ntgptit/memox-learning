import { AlertCircleIcon, FlagIcon, PencilIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { useT } from '@/shared/hooks/use-t'

import type { ExamGroup } from '../domain/exam-model'

import { AttemptMenu, type AttemptMenuProps } from './exam-attempt-bars'
import { ExamGroupExample, ExamGroupInstruction, ExamGroupPassage, ExamGroupPicture, type PassageHighlightProps } from './exam-question'

const SWIPE_HORIZONTAL_MIN = 64
const SWIPE_VERTICAL_MAX = 48

export interface ExamRoomPanesProps {
  context: ReactNode
  contextKey?: string | null
  questionKey?: string | number | null
  rail: ReactNode
  railLabel: string
  onSwipePrevious?: () => void
  onSwipeNext?: () => void
  children: ReactNode
}

export function ExamRoomPanes({ context, contextKey, questionKey, rail, railLabel, onSwipePrevious, onSwipeNext, children }: ExamRoomPanesProps) {
  const t = useT()
  const contextRef = useRef<HTMLElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (questionRef.current !== null) questionRef.current.scrollTop = 0
  }, [questionKey])
  useEffect(() => {
    if (contextRef.current !== null) contextRef.current.scrollTop = 0
  }, [contextKey])

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0]
    if (touch === undefined) return
    const target = event.target as HTMLElement | null
    if (target?.closest('input, textarea, [data-slot="slider"], [data-highlight-passage], [data-filter-bar]') !== null) return
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start === null) return
    if ((window.getSelection()?.toString().trim().length ?? 0) > 0) return
    const touch = event.changedTouches[0]
    if (touch === undefined) return
    const dx = touch.clientX - start.x
    const dy = Math.abs(touch.clientY - start.y)
    if (dy > SWIPE_VERTICAL_MAX || Math.abs(dx) < SWIPE_HORIZONTAL_MIN) return
    if (dx > 0) onSwipePrevious?.()
    else onSwipeNext?.()
  }

  return (
    <div
      data-part="att"
      onTouchStart={onSwipePrevious !== undefined || onSwipeNext !== undefined ? handleTouchStart : undefined}
      onTouchEnd={onSwipePrevious !== undefined || onSwipeNext !== undefined ? handleTouchEnd : undefined}
      onTouchCancel={() => {
        touchStartRef.current = null
      }}
      className="mx-auto flex w-full max-w-360 flex-1 flex-col bg-surface-tint lg:min-h-0 lg:flex-row"
    >
      {context === null ? null : (
        <section
          ref={contextRef}
          aria-label={t('exam.question.passage')}
          tabIndex={0}
          data-part="att/context"
          className="bg-surface-tint px-4 py-5 md:px-8 md:py-8 lg:min-h-0 lg:flex-11 lg:overflow-y-auto lg:px-10 lg:py-8"
        >
          {context}
        </section>
      )}
      <div ref={questionRef} data-part="att/question" className="flex min-w-0 flex-col bg-surface-tint px-2 py-4 sm:px-4 sm:py-6 md:px-8 md:py-8 lg:min-h-0 lg:flex-9 lg:overflow-y-auto lg:px-10">
        <div className="mx-auto flex w-full max-w-180 flex-col gap-6">{children}</div>
      </div>
      <aside aria-label={railLabel} data-part="att/panel" className="hidden flex-col gap-4 border-l border-border bg-surface-tint p-4 scrollbar-gutter-stable lg:flex lg:w-88 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex min-w-0 flex-1 flex-col gap-5 rounded-3xl border border-border bg-surface-raised p-4 shadow-card-rest">{rail}</div>
      </aside>
    </div>
  )
}

export function ExamContextSheet({
  group,
  mediaUrls,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
}: { group: ExamGroup; mediaUrls: Readonly<Record<string, string>> } & PassageHighlightProps) {
  return (
    <article data-part="att/context/sheet" className="scheme-paper mx-auto flex w-full max-w-176 flex-col gap-5 rounded-3xl border border-object-sheet-line bg-object px-5 pt-5 pb-7 text-object-foreground shadow-sheet md:px-10 md:pt-8 md:pb-12 lg:min-h-full">
      {group.instruction === '' ? null : (
        <header className="flex flex-col gap-3">
          <ExamGroupInstruction group={group} />
          <span aria-hidden="true" className="h-1.25 border-t-2 border-b border-t-pillar-exam-foreground/60 border-b-pillar-exam-foreground/35" />
        </header>
      )}
      <ExamGroupExample group={group} />
      <ExamGroupPassage group={group} lead framed={false} highlights={highlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} />
      <ExamGroupPicture group={group} mediaUrls={mediaUrls} />
    </article>
  )
}

function Key({ children }: { children: string }) {
  return <kbd className="inline-grid min-w-6 place-items-center rounded-md border border-border bg-surface-tint px-1.5 type-meta text-foreground tabular-nums">{children}</kbd>
}

export function RoomShortcuts({ options }: { options: number }) {
  const t = useT()
  return (
    <section aria-labelledby="exam-room-keys" className="flex flex-col gap-3 border-t border-border pt-4">
      <h2 id="exam-room-keys" className="type-label text-muted-foreground">
        {t('exam.keys.title')}
      </h2>
      <dl className="flex flex-col gap-2 type-meta text-muted-foreground">
        {options < 1 ? null : (
          <div className="flex items-center gap-2">
            <dt className="flex items-center gap-1">
              <Key>1</Key>
              {options === 1 ? null : (
                <>
                  <span aria-hidden="true">–</span>
                  <Key>{String(options)}</Key>
                </>
              )}
            </dt>
            <dd>{t('exam.keys.choose')}</dd>
          </div>
        )}
        <div className="flex items-center gap-2">
          <dt className="flex items-center gap-1">
            <Key>←</Key>
            <Key>→</Key>
          </dt>
          <dd>{t('exam.keys.move')}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="flex items-center gap-1">
            <Key>F</Key>
          </dt>
          <dd>{t('exam.mark.short')}</dd>
        </div>
      </dl>
    </section>
  )
}

export function QuestionTools({
  bookmarked,
  onToggleBookmark,
  hasNote,
  onNote,
  onReport,
  trailing,
  menu,
}: {
  bookmarked: boolean
  onToggleBookmark: () => void
  hasNote: boolean
  onNote: () => void
  onReport?: () => void
  trailing?: ReactNode
  menu?: AttemptMenuProps
}) {
  const t = useT()
  return (
    <div data-part="att/tools" className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Toggle variant="outline" pressed={bookmarked} onPressedChange={() => onToggleBookmark()}>
          <FlagIcon aria-hidden="true" />
          <span className="max-md:sr-only">{t('exam.mark.short')}</span>
        </Toggle>
        <Button variant="outline" size="sm" onClick={onNote}>
          <PencilIcon aria-hidden="true" />
          <span className="max-md:sr-only">{hasNote ? t('exam.note.edit') : t('exam.note.add')}</span>
        </Button>
        {onReport === undefined ? null : (
          <Button variant="outline" size="sm" onClick={onReport}>
            <AlertCircleIcon aria-hidden="true" />
            <span className="max-md:sr-only">{t('exam.report.action')}</span>
          </Button>
        )}
      </div>
      {trailing}
      {menu === undefined ? null : <AttemptMenu {...menu} />}
    </div>
  )
}
