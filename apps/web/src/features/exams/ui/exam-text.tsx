import { Fragment, type ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { detectExamScript, parseAnnotatedExamText } from '../domain/exam-script'

import { ExamRubyContext, useExamRuby } from './use-exam-ruby'

export function ExamRubyProvider({ showRuby = true, children }: { showRuby?: boolean; children: ReactNode }) {
  return <ExamRubyContext.Provider value={showRuby}>{children}</ExamRubyContext.Provider>
}

function keepShortRanges(text: string): ReactNode {
  const parts = text.split(/(\[[^\]\s]{1,12}\]|\d{1,2}시[～~]\d{1,2}시)/u)
  return parts.length === 1 ? text : parts.map((part, index) => (index % 2 === 1 ? <span key={index} className="whitespace-nowrap">{part}</span> : part))
}

export function ExamText({
  text,
  className,
  freeText = false,
  as: Root = 'span',
  trailing,
}: {
  text: string
  className?: string
  freeText?: boolean
  as?: 'span' | 'p'
  trailing?: ReactNode
}) {
  const showRuby = useExamRuby()
  const script = detectExamScript(text)
  const runs = parseAnnotatedExamText(text).map((run, index) => {
    const inner = run.underline ? <u>{keepShortRanges(run.text)}</u> : keepShortRanges(run.text)
    if (run.reading !== null && showRuby) {
      return (
        <ruby key={index}>
          {inner}
          <rt className="text-muted-foreground select-none">{run.reading}</rt>
        </ruby>
      )
    }
    return <span key={index}>{inner}</span>
  })
  const content = trailing === undefined ? runs : [...runs, <Fragment key="trailing">{trailing}</Fragment>]
  return (
    <Root lang={script ?? undefined} data-free-name={freeText ? '' : undefined} className={cn('break-keep whitespace-pre-line', className)}>
      {content}
    </Root>
  )
}
