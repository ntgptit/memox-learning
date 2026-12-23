import { LanguagesIcon, MessageSquareIcon } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import type { ReaderFontFamily, ReaderLineHeight } from '@/features/preferences'
import { useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'

import { gluedChunks, segmentText, type StoryBlock, type TextSegment } from '../domain/story-blocks'

export interface ReaderBlocksProps {
  blocks: readonly StoryBlock[]
  lang: string
  translationLang: string
  translationsShown: boolean
  shownParagraphs: ReadonlySet<string>
  onToggleParagraph: (blockId: string) => void
  counts: Readonly<Record<string, number>> | null
  selectedId: string | null
  highlightId: string | null
  onOpenComments: (blockId: string) => void
  showParagraphComments?: boolean
  activeTermId: string | null
  savedTermIds?: ReadonlySet<string>
  floating: boolean
  onTermOpenChange: (blockId: string, termId: string, open: boolean) => void
  termTitle: string
  renderTerm: () => ReactNode
  imageUrls: Readonly<Record<string, string>>
  anchorOf: (blockId: string) => string
  lineHeight?: ReaderLineHeight
  fontFamily?: ReaderFontFamily
  inlineComments?: boolean
  inlineTranslations?: boolean
}

const LINE_HEIGHT_CLASS: Readonly<Record<ReaderLineHeight, string>> = {
  compact: 'leading-relaxed',
  normal: 'leading-loose',
  relaxed: 'leading-10',
}

type TextBlock = Extract<StoryBlock, { text: string }>

function runsOf(segments: readonly TextSegment[]): { termId: string | null; segments: TextSegment[] }[] {
  const runs: { termId: string | null; segments: TextSegment[] }[] = []
  for (const segment of segments) {
    const last = runs[runs.length - 1]
    if (last !== undefined && last.termId === segment.termId && segment.termId !== null) last.segments.push(segment)
    else runs.push({ termId: segment.termId, segments: [segment] })
  }
  return runs
}

function Styled({ segment }: { segment: TextSegment }) {
  if (segment.bold && segment.italic) return <strong className="italic">{segment.text}</strong>
  if (segment.bold) return <strong>{segment.text}</strong>
  if (segment.italic) return <em>{segment.text}</em>
  return segment.text
}

interface TermProps {
  block: TextBlock
  termId: string
  segments: readonly TextSegment[]
  part: string
  savedHintId: string
  near: boolean
  props: ReaderBlocksProps
}

const TERM_BUTTON_CLASS = 'inline cursor-pointer'

function Term({ block, termId, segments, part, savedHintId, near, props }: TermProps) {
  const open = props.activeTermId === termId
  const saved = props.savedTermIds?.has(termId) ?? false
  const describedBy = saved ? savedHintId : undefined
  const word = (
    <span className={cn(!saved && 'underline decoration-rail-fill-story/60 decoration-dotted decoration-2 underline-offset-6')}>
      {segments.map((segment, at) => (
        <Styled key={at} segment={segment} />
      ))}
    </span>
  )
  const mark = (control: ReactNode) => (
    <mark
      data-part={part}
      data-saved={saved ? '' : undefined}
      className={cn('rounded-sm leading-9 text-inherit motion-safe:transition-colors motion-safe:duration-200 md:leading-10 large-type:leading-14', saved ? 'bg-accent' : 'bg-transparent', open && (saved ? 'ring-2 ring-accent-foreground/30' : 'bg-rail-fill-story/15'))}
    >
      {control}
    </mark>
  )
  if (!near) return mark(<span className={cn(TERM_BUTTON_CLASS, 'inline-block')}>{word}</span>)
  return (
    <Popover open={open && props.floating} onOpenChange={(next) => props.onTermOpenChange(block.id, termId, next)}>
      {mark(
        <PopoverTrigger data-hit="inline" aria-describedby={describedBy} className={TERM_BUTTON_CLASS}>
          {word}
        </PopoverTrigger>,
      )}
      <PopoverContent data-term-lookup="" align="start" sideOffset={8} className="max-h-below-reader-bar overflow-y-auto">
        <PopoverTitle className="sr-only">{props.termTitle}</PopoverTitle>
        {props.renderTerm()}
      </PopoverContent>
    </Popover>
  )
}

interface ParagraphProps {
  block: TextBlock
  props: ReaderBlocksProps
  part: string
  savedHintId: string
  near: boolean
}

function BlockText({ block, props, part, savedHintId, near }: ParagraphProps) {
  const segments = segmentText(block.text, block.marks, block.terms ?? [])
  const termIds = [...new Set(segments.flatMap((segment) => (segment.termId === null ? [] : [segment.termId])))]
  const partOf = (termId: string) => {
    const index = termIds.indexOf(termId) + 1
    return `${part}/term${index === 1 ? '' : `-${index}`}`
  }
  const chunks = gluedChunks(segments)
  const lastChunk = chunks[chunks.length - 1]
  if (lastChunk !== undefined && !lastChunk.glued) {
    const lastSegment = lastChunk.segments[lastChunk.segments.length - 1]
    if (lastSegment !== undefined && lastSegment.termId === null) {
      lastChunk.segments[lastChunk.segments.length - 1] = { ...lastSegment, text: glueLastWord(lastSegment.text) }
    }
  }
  return chunks.map((chunk, index) => {
    const runs = runsOf(chunk.segments).map((run, at) =>
      run.termId === null ? (
        <Fragment key={at}>
          {run.segments.map((segment, place) => (
            <Styled key={place} segment={segment} />
          ))}
        </Fragment>
      ) : (
        <Term key={at} block={block} termId={run.termId} segments={run.segments} part={partOf(run.termId)} savedHintId={savedHintId} near={near} props={props} />
      ),
    )
    return chunk.glued ? (
      <span key={index} className="whitespace-nowrap">
        {runs}
      </span>
    ) : (
      <span key={index}>{runs}</span>
    )
  })
}

function CommentButton({ blockId, props, part }: { blockId: string; props: ReaderBlocksProps; part: string }) {
  const t = useT()
  const count = props.counts?.[blockId] ?? 0
  return (
    <Button
      data-part={`${part}/cc`}
      variant={count > 0 ? 'ghost' : 'quiet'}
      size={count > 0 ? 'sm' : 'icon-sm'}
      className={cn(count > 0 && 'px-2')}
      aria-label={count > 0 ? t('story.comments.count', { count }) : t('story.comments.openParagraph')}
      aria-expanded={props.selectedId === blockId}
      onClick={() => props.onOpenComments(blockId)}
    >
      <MessageSquareIcon data-icon={count > 0 ? 'inline-start' : undefined} aria-hidden="true" />
      {count > 0 ? count : null}
    </Button>
  )
}

function ControlSpace() {
  return <span aria-hidden="true" className={buttonVariants({ variant: 'quiet', size: 'icon-sm', className: 'invisible' })} />
}

function Paragraph({ block, props, part, savedHintId, near }: ParagraphProps) {
  const t = useT()
  const fontStyle = useCardFontStyle(props.lang)
  const translated = block.translation !== undefined && block.translation !== ''
  const inlineTranslations = props.inlineTranslations !== false
  const shown = translated && (props.translationsShown || (inlineTranslations && props.shownParagraphs.has(block.id)))
  const showCommentButton = (props.showParagraphComments ?? true) && props.inlineComments !== false
  const showTranslationButton = translated && inlineTranslations && !props.translationsShown
  const hasActions = showTranslationButton || showCommentButton
  const commented = (props.counts?.[block.id] ?? 0) > 0
  const lineClass = LINE_HEIGHT_CLASS[props.lineHeight ?? 'normal']
  const Text = block.kind === 'quote' ? 'blockquote' : 'p'
  return (
    <div
      id={props.anchorOf(block.id)}
      data-part={part}
      className={cn(
        'relative -mx-3 rounded-2xl py-2 motion-safe:transition-colors motion-safe:duration-700',
        hasActions ? 'flex items-start gap-3 pr-2 pl-3 xl:block xl:px-3' : 'px-3',
        hasActions && showTranslationButton && 'xl:min-h-21',
        (props.selectedId === block.id || props.highlightId === block.id) && 'bg-muted',
      )}
    >
      <div className={cn(hasActions && 'min-w-0 flex-1')}>
        <Text
          data-reading-text=""
          lang={props.lang === '' ? undefined : props.lang}
          style={fontStyle}
          className={cn(
            'break-keep text-foreground text-scaled-lg md:text-scaled-xl',
            lineClass,
            props.fontFamily === 'serif' && 'reader-font-serif',
            block.kind === 'quote' && 'rounded-2xl border border-border border-l-4 border-l-pillar-story-foreground/45 bg-surface-raised px-5 py-4 shadow-card-rest',
          )}
        >
          <BlockText block={block} props={props} part={part} savedHintId={savedHintId} near={near} />
        </Text>
        {shown ? (
          <p data-part={`${part}/tr`} lang={props.translationLang === '' ? undefined : props.translationLang} className="mt-1 text-muted-foreground type-body">
            {block.translation}
          </p>
        ) : null}
      </div>
      {hasActions ? (
        <div className="flex shrink-0 flex-col items-end gap-1 xl:absolute xl:top-2 xl:right-full xl:mr-3 xl:w-16">
          {showTranslationButton && !near ? <ControlSpace /> : null}
          {showTranslationButton && near ? (
            <Button variant="quiet" size="icon-sm" aria-label={t('story.reader.paragraphTranslation')} aria-pressed={shown} onClick={() => props.onToggleParagraph(block.id)}>
              <LanguagesIcon aria-hidden="true" />
            </Button>
          ) : null}
          {showCommentButton ? near || commented ? <CommentButton blockId={block.id} props={props} part={part} /> : <ControlSpace /> : null}
        </div>
      ) : null}
    </div>
  )
}

const IMAGE_PLACEHOLDER = 'grid aspect-16/10 place-items-center rounded-2xl border border-border bg-surface-raised text-muted-foreground type-meta'

function StoryImage({ url, caption }: { url: string; caption: string | null }) {
  const t = useT()
  const [failed, setFailed] = useState(false)
  if (failed) return <div className={IMAGE_PLACEHOLDER}>{t('story.reader.imageFailed')}</div>
  return <img src={url} alt={caption ?? ''} onError={() => setFailed(true)} className="w-full rounded-2xl object-cover" />
}

export function ReaderBlock({ block, props, part, savedHintId, near }: { block: StoryBlock; props: ReaderBlocksProps; part: string; savedHintId: string; near: boolean }) {
  const t = useT()
  if (block.kind === 'divider') return <Separator id={props.anchorOf(block.id)} className="my-4" />
  if (block.kind === 'image') {
    const url = props.imageUrls[block.assetId]
    return (
      <figure id={props.anchorOf(block.id)} className="my-2 flex flex-col gap-2">
        {url === undefined ? <div className={IMAGE_PLACEHOLDER}>{t('story.reader.imageNeedsNetwork')}</div> : <StoryImage key={url} url={url} caption={block.caption} />}
        {block.caption === null ? null : <figcaption className="text-muted-foreground type-meta">{block.caption}</figcaption>}
      </figure>
    )
  }
  if (block.kind === 'heading') {
    return (
      <h2 id={props.anchorOf(block.id)} lang={props.lang === '' ? undefined : props.lang} className="mt-4 break-keep type-heading text-foreground">
        {block.text}
      </h2>
    )
  }
  return <Paragraph block={block} props={props} part={part} savedHintId={savedHintId} near={near} />
}
