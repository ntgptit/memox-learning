import { HighlighterIcon } from 'lucide-react'
import { Fragment, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup } from '@/shared/ui'

import { segmentTextWithHighlights, type HighlightTone, type TextHighlight } from '../domain/exam-annotations'
import { detectExamScript, parseAnnotatedExamText } from '../domain/exam-script'

import { useExamRuby } from './use-exam-ruby'

export interface ExamHighlightPassageProps {
  text: string
  highlights?: readonly TextHighlight[]
  onAddHighlight?: (start: number, end: number, tone: HighlightTone) => void
  onRemoveHighlight?: (id: string) => void
  className?: string
}

interface StyledSubChunk {
  text: string
  highlight: TextHighlight | null
}

interface StyledRun {
  underline: boolean
  reading: string | null
  chunks: StyledSubChunk[]
}

function isRtElement(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'RT'
}

function baseTextLength(node: Node): number {
  if (isRtElement(node)) return 0
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').length
  let length = 0
  for (const child of node.childNodes) length += baseTextLength(child)
  return length
}

function baseOffsetOf(container: HTMLElement, targetNode: Node, targetOffset: number): number {
  let count = 0
  let found = false

  const walk = (node: Node): void => {
    if (found) return
    if (isRtElement(node)) {
      if (node === targetNode || node.contains(targetNode)) found = true
      return
    }
    if (node === targetNode) {
      if (node.nodeType === Node.TEXT_NODE) {
        count += Math.min(targetOffset, (node.textContent ?? '').length)
      } else {
        const limit = Math.min(targetOffset, node.childNodes.length)
        for (let i = 0; i < limit; i += 1) {
          const child = node.childNodes[i]
          if (child !== undefined) count += baseTextLength(child)
        }
      }
      found = true
      return
    }
    if (node.nodeType === Node.TEXT_NODE) {
      count += (node.textContent ?? '').length
      return
    }
    for (const child of node.childNodes) {
      walk(child)
      if (found) return
    }
  }

  walk(container)
  return count
}

function selectionOffsets(container: HTMLElement): { start: number; end: number } | null {
  const selection = window.getSelection()
  if (selection === null || selection.isCollapsed || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) return null
  const start = baseOffsetOf(container, range.startContainer, range.startOffset)
  const end = baseOffsetOf(container, range.endContainer, range.endOffset)
  if (end <= start) return null
  return { start, end }
}

function buildStyledRuns(rawText: string, highlights: readonly TextHighlight[] | undefined): StyledRun[] {
  const runs = parseAnnotatedExamText(rawText)
  const plainText = runs.map((run) => run.text).join('')
  const segments = segmentTextWithHighlights(plainText, highlights)
  const segmentRanges: Array<{ start: number; end: number; highlight: TextHighlight | null }> = []
  let cursor = 0
  for (const segment of segments) {
    const start = cursor
    const end = cursor + segment.text.length
    cursor = end
    if (segment.text.length > 0) segmentRanges.push({ start, end, highlight: segment.highlight })
  }
  const styledRuns: StyledRun[] = []
  let offset = 0
  for (const run of runs) {
    const runStart = offset
    const runEnd = offset + run.text.length
    offset = runEnd
    if (run.text.length === 0) continue
    const chunks: StyledSubChunk[] = []
    for (const segment of segmentRanges) {
      const from = Math.max(runStart, segment.start)
      const to = Math.min(runEnd, segment.end)
      if (to > from) chunks.push({ text: plainText.slice(from, to), highlight: segment.highlight })
    }
    styledRuns.push({ underline: run.underline, reading: run.reading, chunks })
  }
  return styledRuns
}

const TONE_CLASS: Readonly<Record<HighlightTone, string>> = {
  warm: 'rounded-xs bg-pillar-award px-0.5 text-pillar-award-foreground',
  cool: 'rounded-xs bg-pillar-exam px-0.5 text-pillar-exam-foreground',
}

export function ExamHighlightPassage({ text, highlights, onAddHighlight, onRemoveHighlight, className }: ExamHighlightPassageProps) {
  const t = useT()
  const showRuby = useExamRuby()
  const script = detectExamScript(text)
  const contentRef = useRef<HTMLDivElement>(null)
  const [pending, setPending] = useState<{ start: number; end: number } | null>(null)
  const [prevText, setPrevText] = useState(text)
  if (prevText !== text) {
    setPrevText(text)
    setPending(null)
  }
  const runs = buildStyledRuns(text, highlights)

  const renderSubChunk = (chunk: StyledSubChunk, key: string) => {
    const mark = chunk.highlight
    if (mark === null) return <Fragment key={key}>{chunk.text}</Fragment>
    if (onRemoveHighlight === undefined) {
      return (
        <mark key={`${mark.id}-${key}`} className={TONE_CLASS[mark.tone]}>
          {chunk.text}
        </mark>
      )
    }
    return (
      <mark
        key={`${mark.id}-${key}`}
        role="button"
        tabIndex={0}
        aria-label={t('exam.highlight.remove')}
        title={t('exam.highlight.remove')}
        onClick={() => onRemoveHighlight(mark.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onRemoveHighlight(mark.id)
          }
        }}
        className={cn(TONE_CLASS[mark.tone], 'cursor-pointer hover:opacity-80')}
      >
        {chunk.text}
      </mark>
    )
  }

  const captureSelection = () => {
    if (onAddHighlight === undefined || contentRef.current === null) return
    setPending(selectionOffsets(contentRef.current))
  }

  const applyTone = (tone: HighlightTone) => {
    if (pending === null || onAddHighlight === undefined) return
    onAddHighlight(pending.start, pending.end, tone)
    setPending(null)
    window.getSelection()?.removeAllRanges()
  }

  return (
    <div className="flex flex-col gap-2">
      {pending === null || onAddHighlight === undefined ? null : (
        <div role="toolbar" aria-label={t('exam.highlight.warm')} className="self-start rounded-2xl border border-border bg-surface-raised p-1.5 shadow-popover-elevated">
          <ActionGroup className="gap-2">
            <Button variant="outline" size="sm" onClick={() => applyTone('warm')}>
              <HighlighterIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.highlight.warm')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyTone('cool')}>
              <HighlighterIcon data-icon="inline-start" aria-hidden="true" />
              {t('exam.highlight.cool')}
            </Button>
          </ActionGroup>
        </div>
      )}
      <div
        ref={contentRef}
        data-highlight-passage=""
        lang={script ?? undefined}
        onMouseUp={captureSelection}
        onTouchEnd={captureSelection}
        onKeyUp={captureSelection}
        className={cn('break-keep whitespace-pre-line', className)}
      >
        {runs.map((run, runIndex) => {
          const nodes = run.chunks.map((chunk, chunkIndex) => renderSubChunk(chunk, `${runIndex}-${chunkIndex}`))
          const base = run.underline ? <u>{nodes}</u> : nodes
          if (run.reading !== null && showRuby) {
            return (
              <ruby key={runIndex}>
                {base}
                <rt className="text-muted-foreground select-none">{run.reading}</rt>
              </ruby>
            )
          }
          return <Fragment key={runIndex}>{base}</Fragment>
        })}
      </div>
    </div>
  )
}
