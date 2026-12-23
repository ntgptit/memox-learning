import { useLayoutEffect, useRef, type ReactNode } from 'react'

import type { EbookItemGradeStatus, ExerciseFillBlankSize } from '../schema/index.ts'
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
  sizePreset?: ExerciseFillBlankSize
  useEmUnits?: boolean
  inlineLineMode?: boolean
  describedBy?: string
}

const PRESET_EM: Readonly<Record<Exclude<ExerciseFillBlankSize, 'line' | 'rest'>, number>> = {
  xs: 4,
  s: 6.5,
  m: 9.5,
  l: 14,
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
  sizePreset,
  useEmUnits = false,
  inlineLineMode = false,
  describedBy,
}: BookBlankInputProps): ReactNode {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const isLineTextarea = (sizePreset === 'line' || sizePreset === 'rest') && !inlineLineMode

  useLayoutEffect(() => {
    if (!isLineTextarea) return
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    if (el.scrollHeight > 0) el.style.height = `${String(el.scrollHeight)}px`
  }, [isLineTextarea, value])

  if (isLineTextarea) {
    return (
      <textarea
        ref={textareaRef}
        rows={1}
        data-hit="inline"
        data-ebook-blank=""
        data-blank-size={sizePreset}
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
        className="eb-blank-input eb-blank-textarea block w-full min-w-12 resize-none overflow-hidden rounded-none border-0 border-b-[1.5px] bg-transparent px-1 py-0.5 text-base leading-normal align-baseline outline-none disabled:cursor-default disabled:opacity-85"
      />
    )
  }

  let widthStyle: { width: string } | undefined
  if (!fullWidth) {
    if (useEmUnits) {
      const baseEm = sizePreset === 'line' || sizePreset === 'rest' ? 12 : PRESET_EM[sizePreset ?? 'm']
      const contentEm = value.length > 0 ? Math.min(36, Math.ceil(value.length * 1.1) + 1.5) : 0
      widthStyle = { width: `${String(Math.max(baseEm, contentEm))}em` }
    } else {
      const maxChars = minChars === undefined ? 26 : 36
      widthStyle = { width: `${Math.max(7, Math.min(maxChars, Math.max(minChars ?? 0, value.length + 3)))}ch` }
    }
  }

  return (
    <input
      type="text"
      data-hit="inline"
      data-ebook-blank=""
      data-blank-size={sizePreset}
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
        fullWidth ? 'w-full min-w-16 sm:min-w-20' : sizePreset === 'xs' ? 'min-w-[3.5em] max-w-full' : 'min-w-[6ch] max-w-full'
      }`}
    />
  )
}
