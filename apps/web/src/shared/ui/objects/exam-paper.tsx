import { Badge } from '@/components/ui/badge'
import { cn } from '@/shared/lib/utils'

export type ExamPaperSize = 'hero' | 'md' | 'sm' | 'xs' | 'stage'

const SIZE: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'h-56 w-77 md:h-110 md:w-95 large-type:h-auto large-type:min-h-56 large-type:md:h-auto large-type:md:min-h-110',
  md: 'h-56 w-77 md:h-75 md:w-80 large-type:h-auto large-type:min-h-56 large-type:md:h-auto large-type:md:min-h-75',
  sm: 'h-38 w-48',
  xs: 'h-22 w-26 large-type:h-auto large-type:min-h-22',
  stage: 'h-31 w-23 md:h-52 md:w-41 @2xl:h-74 @2xl:w-59',
}
const RADIUS: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'rounded-2xl',
  md: 'rounded-2xl',
  sm: 'rounded-2xl',
  xs: 'rounded-lg',
  stage: 'rounded-xl md:rounded-2xl',
}
const SHEET: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'px-4.5 py-4 md:px-6.5 md:py-6',
  md: 'px-4.5 py-4 md:px-5 md:py-4.5',
  sm: 'px-3.5 py-3',
  xs: 'px-3 py-2',
  stage: 'p-2.5 md:px-5 md:py-4.5',
}
const RULE: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'mt-2.5 mb-3 md:mt-3.5 md:mb-4',
  md: 'mt-2.5 mb-3 md:mt-3.5 md:mb-4',
  sm: 'mt-1.5 mb-2',
  xs: 'mt-1.5 mb-1.5',
  stage: 'mt-3 mb-3.5',
}
const PASSAGE: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'md:mt-3.5',
  md: 'md:mt-2.5',
  sm: 'md:hidden',
  xs: 'md:hidden',
  stage: 'md:hidden @2xl:mt-3.5 @2xl:flex',
}
const OPTIONS: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'mt-3 gap-x-2.5 gap-y-2 md:mt-4 md:gap-x-3.5 md:gap-y-2.5',
  md: 'mt-3 gap-x-2.5 gap-y-2 md:mt-3 md:gap-x-3.5 md:gap-y-2.5',
  sm: 'mt-1.5 gap-x-2 gap-y-1.5',
  xs: 'mt-auto gap-x-2 gap-y-1',
  stage: 'mt-auto gap-x-3.5 gap-y-3',
}

export interface ExamPaperQuestion {
  number: string
  text: string
}

export interface ExamPaperProps {
  format?: string
  heading?: string
  question?: ExamPaperQuestion
  options?: readonly [string, string, string, string]
  selected?: number
  passage?: string
  next?: ExamPaperQuestion
  lang: string
  label: string
  size?: ExamPaperSize
  part?: string
  className?: string
}

const RESERVE: Readonly<Record<ExamPaperSize, string>> = {
  hero: 'pr-5 pb-8 pl-6 md:pr-7 md:pb-12 md:pl-12',
  md: 'pr-5 pb-8 pl-6 md:pr-6 md:pb-11 md:pl-10',
  sm: 'pr-3 pb-5 pl-4',
  xs: 'pt-1 pr-2 pb-3 pl-3',
  stage: 'sheet-lines-on-stage px-1.5 py-1 md:p-2 @2xl:px-3 @2xl:py-2.5',
}

const BACK: Readonly<Record<ExamPaperSize, { far: string; near: string | null }>> = {
  hero: {
    far: '-translate-x-3 translate-y-4 -rotate-5 md:-translate-x-5.5 md:translate-y-6.5 md:-rotate-6',
    near: 'translate-x-3.5 translate-y-3 rotate-3',
  },
  md: {
    far: '-translate-x-3 translate-y-4 -rotate-5 md:-translate-x-5.5 md:translate-y-6.5 md:-rotate-6',
    near: 'translate-x-3.5 translate-y-3 rotate-3',
  },
  sm: {
    far: '-translate-x-2.5 translate-y-3 -rotate-4',
    near: 'translate-x-2 translate-y-2 rotate-3',
  },
  xs: {
    far: '-translate-x-1.5 translate-y-1.5 -rotate-4',
    near: 'translate-x-1 translate-y-1 rotate-3',
  },
  stage: { far: '-rotate-5', near: null },
}

const TILT: Partial<Record<ExamPaperSize, string>> = { stage: 'rotate-4' }

const PASSAGE_LINES = ['w-24/25', 'w-11/12', 'w-23/25'] as const
const TALL_PASSAGE_LINES = [...PASSAGE_LINES, 'w-3/5'] as const
const BLANK_OPTIONS = [0, 1, 2, 3] as const

function BlankLine({ className }: { className: string }) {
  return <i data-blank-line="" aria-hidden="true" className={cn('block h-1.75 rounded-full bg-object-sheet-rule', className)} />
}

function BlankQuestion() {
  return (
    <div className="flex gap-2">
      <BlankLine className="mt-1.5 w-4 shrink-0" />
      <div className="flex flex-1 flex-col gap-2 pt-1.5">
        <BlankLine className="w-full" />
        <BlankLine className="w-3/5" />
      </div>
    </div>
  )
}

function Bubble({ index, chosen, compact = false }: { index: number; chosen: boolean; compact?: boolean }) {
  return (
    <span
      data-chosen={chosen ? '' : undefined}
      className={cn(
        'grid shrink-0 place-items-center rounded-full border tabular-nums type-label',
        compact ? 'size-5' : 'size-6.5',
        chosen ? 'border-primary bg-primary text-primary-foreground shadow-bubble-on' : 'border-object-sheet-mark bg-object text-pillar-exam-foreground shadow-bubble',
      )}
    >
      {index + 1}
    </span>
  )
}

function QuestionLine({ question }: { question: ExamPaperQuestion }) {
  return (
    <p className="flex gap-2 type-body">
      <b className="shrink-0">{question.number}.</b>
      <span className="line-clamp-2 break-keep md:line-clamp-3">{question.text}</span>
    </p>
  )
}

function CompactSheet({ selected, passage, className }: { selected?: number; passage: boolean; className?: string }) {
  return (
    <div data-slot="exam-paper-compact" className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div className="flex items-center justify-between gap-2">
        <i data-slot="exam-paper-header-bar" aria-hidden="true" className="block h-1.5 w-8 rounded-full bg-pillar-exam-foreground/70" />
        <BlankLine className="h-1.5 w-5" />
      </div>
      <div aria-hidden="true" data-slot="exam-paper-rule" className={cn('h-1 shrink-0 border-t-2 border-b border-t-pillar-exam-foreground/60 border-b-pillar-exam-foreground/35', RULE.xs)} />
      <div className="flex flex-col gap-1">
        <BlankLine className="h-1.5 w-full" />
        <BlankLine className="h-1.5 w-3/4" />
      </div>
      {passage ? (
        <div className="mt-2 flex flex-col gap-1 rounded-sm border border-object-sheet-line px-1.5 py-1">
          <BlankLine className="h-1.5 w-full" />
          <BlankLine className="h-1.5 w-4/5" />
        </div>
      ) : null}
      <div className={cn('grid grid-cols-2', OPTIONS.xs)}>
        {BLANK_OPTIONS.map((index) => (
          <span key={index} className="flex min-w-0 items-center gap-1.5">
            <span
              data-slot="exam-paper-dot"
              data-chosen={selected === index ? '' : undefined}
              className={cn(
                'size-2.5 shrink-0 rounded-full border',
                selected === index ? 'border-primary bg-primary shadow-bubble-on' : 'border-object-sheet-mark bg-object shadow-bubble',
              )}
            />
            <BlankLine className="h-1.5 flex-1" />
          </span>
        ))}
      </div>
    </div>
  )
}

type FullSheetProps = Pick<ExamPaperProps, 'format' | 'heading' | 'question' | 'options' | 'selected' | 'passage' | 'next'> & { size: ExamPaperSize }

function FullSheet({ format, heading, question, options, selected, passage, next, size }: FullSheetProps) {
  const compact = size === 'sm'
  return (
    <>
      <div className="flex items-center justify-between gap-2.5">
        {format === undefined ? <BlankLine className="w-16" /> : <Badge variant="exam">{format}</Badge>}
        {heading === undefined ? <BlankLine className="w-20" /> : <span className="truncate break-keep text-pillar-exam-foreground type-item">{heading}</span>}
      </div>
      <div aria-hidden="true" data-slot="exam-paper-rule" className={cn('h-1.25 shrink-0 border-t-2 border-b border-t-pillar-exam-foreground/60 border-b-pillar-exam-foreground/35', RULE[size])} />
      {question === undefined ? <BlankQuestion /> : <QuestionLine question={question} />}
      <div className={cn('hidden rounded-md border border-object-sheet-line px-3.5 py-3 md:flex md:flex-col md:gap-2', PASSAGE[size])}>
        {passage === undefined ? (
          (size === 'stage' ? TALL_PASSAGE_LINES : PASSAGE_LINES).map((width) => <i key={width} aria-hidden="true" className={cn('block h-1.75 rounded-full bg-object-sheet-rule', width)} />)
        ) : (
          <p className="line-clamp-3 text-object-muted-foreground type-meta">{passage}</p>
        )}
      </div>
      <div className={cn('grid grid-cols-2', OPTIONS[size])}>
        {options === undefined
          ? BLANK_OPTIONS.map((index) => (
              <span key={index} className="flex min-w-0 items-center gap-2">
                <Bubble index={index} chosen={false} compact={compact} />
                <BlankLine className="w-7/10" />
              </span>
            ))
          : options.map((option, index) => (
              <span key={index} className="flex min-w-0 items-center gap-2 type-body">
                <Bubble index={index} chosen={selected === index} compact={compact} />
                <span className="truncate break-keep">{option}</span>
              </span>
            ))}
      </div>
      {next === undefined ? null : (
        <div className="mt-4.5 hidden opacity-45 md:block large-type:md:hidden">
          <QuestionLine question={next} />
          <div aria-hidden="true" className="mt-2.5 grid grid-cols-2 gap-x-3.5 gap-y-2.5">
            {[0, 1, 2, 3].map((index) => (
              <span key={index} className="flex items-center gap-2">
                <Bubble index={index} chosen={false} />
                <i className="block h-1.75 w-7/10 rounded-full bg-object-sheet-rule" />
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

export function ExamPaper({ lang, label, size = 'hero', part, className, ...content }: ExamPaperProps) {
  const { far, near } = BACK[size]
  return (
    <div
      data-slot="exam-paper"
      data-part={part}
      data-object=""
      data-size={size}
      data-reserve="stack"
      role="img"
      aria-label={label}
      className={cn('scheme-paper shrink-0', RESERVE[size], className)}
    >
      <div className={cn('relative flex', SIZE[size])}>
        <div aria-hidden="true" className={cn('absolute inset-0 bg-object-sheet-back shadow-sheet-back', RADIUS[size], far)} />
        {near === null ? null : <div aria-hidden="true" className={cn('absolute inset-0 border border-object-sheet-line bg-object shadow-sheet-back', RADIUS[size], near)} />}
        <div
          lang={lang}
          className={cn(
            'absolute inset-0 flex flex-col overflow-hidden border border-object-sheet-line border-t-object bg-object text-object-foreground shadow-sheet large-type:relative large-type:min-w-0 large-type:flex-1',
            'transition duration-200 ease-out lift:shadow-sheet-lift motion-safe:lift:-translate-y-1 motion-safe:press:translate-y-0 motion-reduce:transition-none',
            RADIUS[size],
            SHEET[size],
            TILT[size],
          )}
        >
          {size === 'xs' || size === 'stage' ? <CompactSheet selected={content.selected} passage={size === 'stage'} className={size === 'stage' ? 'md:hidden' : undefined} /> : null}
          {size === 'xs' ? null : size === 'stage' ? (
            <div className="flex min-h-0 flex-1 flex-col max-md:hidden">
              <FullSheet {...content} size={size} />
            </div>
          ) : (
            <FullSheet {...content} size={size} />
          )}
        </div>
      </div>
    </div>
  )
}

export function MiniSheet({ className }: { className?: string }) {
  return (
    <span data-slot="mini-sheet" aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', 'bg-pillar-exam', className)}>
      <span className="flex h-8 w-6.5 -rotate-4 flex-col gap-0.75 rounded-xs bg-object px-1 py-1.25 shadow-sheet-mini">
        <i className="block h-0.5 rounded-full bg-object-sheet-mark" />
        <i className="block h-0.5 rounded-full bg-object-sheet-mark" />
        <i className="block h-0.5 w-3/5 rounded-full bg-object-sheet-mark" />
        <em className="mt-auto block size-1.75 rounded-full bg-primary" />
      </span>
    </span>
  )
}
