import type { ReactNode } from 'react'

import type { EbookItemGradeStatus } from '../schema/index.ts'
import { stripInlineEmphasis } from './book-inline-text.tsx'

export interface BookWriteAreaProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  placeholder?: string
  disabled?: boolean
  surface?: 'default' | 'notebook'
  /** Lines the area opens with. */
  lines?: number
  status?: EbookItemGradeStatus
  describedBy?: string
  lang?: string
}

export function BookWriteArea({
  value,
  onChange,
  ariaLabel,
  placeholder,
  disabled,
  surface = 'default',
  lines,
  status,
  describedBy,
  lang,
}: BookWriteAreaProps): ReactNode {
  const isNotebook = surface === 'notebook'
  return (
    <textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={stripInlineEmphasis(placeholder)}
      disabled={disabled}
      aria-label={stripInlineEmphasis(ariaLabel)}
      aria-describedby={describedBy}
      lang={lang}
      aria-invalid={status === 'incorrect' || undefined}
      data-ebook-write={surface}
      data-grade-status={status}
      rows={lines ?? (isNotebook ? 5 : 2)}
      className={
        isNotebook
          ? 'eb-write-notebook w-full resize-y border-0 border-b-[1.5px] bg-transparent px-0.5 py-0 text-base leading-8 outline-none disabled:cursor-default disabled:opacity-80'
          : 'eb-write-area min-h-16 w-full resize-y rounded-md border px-3 py-2 text-base leading-relaxed shadow-2xs outline-none transition-colors disabled:cursor-default disabled:opacity-80'
      }
    />
  )
}
