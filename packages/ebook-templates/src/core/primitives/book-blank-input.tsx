import type { ReactNode } from 'react'

import type { EbookItemGradeStatus } from '../schema/index.ts'
import { stripInlineEmphasis } from './book-inline-text.tsx'

export interface BookBlankInputProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  placeholder?: string
  disabled?: boolean
  status?: EbookItemGradeStatus
  fullWidth?: boolean
  minChars?: number
  describedBy?: string
}

export function BookBlankInput({
  value,
  onChange,
  ariaLabel,
  placeholder,
  disabled,
  status,
  fullWidth = false,
  minChars,
  describedBy,
}: BookBlankInputProps): ReactNode {
  const baseChars = minChars !== undefined ? Math.max(7, Math.min(36, minChars)) : 7
  const widthStyle = fullWidth
    ? undefined
    : { width: `${Math.max(baseChars, Math.min(36, value.length + 3))}ch` }

  return (
    <input
      type="text"
      data-hit="inline"
      data-ebook-blank=""
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={stripInlineEmphasis(placeholder)}
      disabled={disabled}
      aria-label={stripInlineEmphasis(ariaLabel)}
      aria-describedby={describedBy}
      aria-invalid={status === 'incorrect' || undefined}
      data-grade-status={status}
      autoComplete="off"
      spellCheck={false}
      style={widthStyle}
      className={`eb-blank-input inline-block h-7 rounded-none border-0 border-b-[1.5px] bg-transparent px-1 py-0 text-base leading-normal align-baseline outline-none disabled:cursor-default disabled:opacity-85 ${
        fullWidth ? 'w-full min-w-20' : 'min-w-[6ch] max-w-full'
      }`}
    />
  )
}
