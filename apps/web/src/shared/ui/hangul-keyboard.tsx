import { ArrowBigUpIcon, ChevronDownIcon, CornerDownLeftIcon, DeleteIcon, KeyboardIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { haptic } from '@/shared/lib/haptics'
import { eraseHangulAt, HANGUL_NUMBER_ROW, HANGUL_ROWS, typeHangulAt } from '@/shared/lib/hangul-input'
import { cn } from '@/shared/lib/utils'

export interface HangulKeyboardLabels {
  group: string
  shift: string
  erase: string
  space: string
  spaceName: string
  enter: string
}

export interface HangulKeyboardProps {
  value: string
  onChange: (value: string) => void
  onEnter: () => void
  fieldRef?: RefObject<HTMLInputElement | null> | undefined
  labels: HangulKeyboardLabels
  toolbar?: ReactNode
  disabled?: boolean
  ref?: RefObject<HTMLDivElement | null>
  className?: string
}

const ERASE_HOLD_MS = 400
const ERASE_REPEAT_MS = 70

const keepFocus = (event: PointerEvent) => event.preventDefault()

type KeyProps = Omit<ComponentProps<typeof Button>, 'onClick' | 'onPointerDown'> & { onPress: () => void }

function Key({ onPress, disabled = false, className, ...button }: KeyProps) {
  return (
    <Button
      {...button}
      disabled={disabled}
      data-hit="none"
      className={cn('relative', className)}
      onPointerDown={(event: PointerEvent) => {
        keepFocus(event)
        if (!disabled && event.button === 0) onPress()
      }}
      onClick={(event: MouseEvent) => {
        if (event.detail === 0 && !disabled) onPress()
      }}
    />
  )
}

export function HangulKeyboardToggle({ open, onToggle, fieldRef, label, disabled = false, className }: { open: boolean; onToggle: () => void; fieldRef?: RefObject<HTMLInputElement | null> | undefined; label: string; disabled?: boolean; className?: string }) {
  const Icon = open ? ChevronDownIcon : KeyboardIcon
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      aria-expanded={open}
      disabled={disabled}
      className={className}
      onClick={() => {
        onToggle()
        fieldRef?.current?.focus()
      }}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

export function HangulKeyboard({ value, onChange, onEnter, fieldRef, labels, toolbar, disabled = false, ref, className }: HangulKeyboardProps) {
  const [shifted, setShifted] = useState(false)
  const rows = shifted ? HANGUL_ROWS.shifted : HANGUL_ROWS.plain
  const latestValue = useRef(value)
  const last = useRef<{ value: string; caret: number } | null>(null)
  useLayoutEffect(() => {
    latestValue.current = value
    const field = fieldRef?.current
    if (field !== null && field !== undefined && last.current !== null && last.current.value === value) field.setSelectionRange(last.current.caret, last.current.caret)
  })
  const read = () => {
    const field = fieldRef?.current
    const text = latestValue.current
    const drawn = field !== null && field !== undefined && field.value === text
    const start = drawn ? (field.selectionStart ?? text.length) : (last.current?.caret ?? text.length)
    const end = drawn ? (field.selectionEnd ?? start) : start
    const joinBefore = start === end && (start === text.length || (last.current !== null && last.current.value === text && last.current.caret === start))
    return { caret: { value: text, selectionStart: start, selectionEnd: end }, joinBefore }
  }
  const apply = (next: { value: string; selectionStart: number }) => {
    last.current = { value: next.value, caret: next.selectionStart }
    latestValue.current = next.value
    onChange(next.value)
  }
  const holdTimer = useRef<number | undefined>(undefined)
  const repeatTimer = useRef<number | undefined>(undefined)
  const stopErasing = () => {
    window.clearTimeout(holdTimer.current)
    window.clearInterval(repeatTimer.current)
  }
  useEffect(() => stopErasing, [])

  const press = (key: string) => {
    haptic('tick')
    const { caret, joinBefore } = read()
    apply(typeHangulAt(caret, key, joinBefore))
    if (shifted) setShifted(false)
  }
  const erase = () => {
    haptic('tick')
    const { caret, joinBefore } = read()
    apply(eraseHangulAt(caret, joinBefore))
  }
  const hasText = value.trim() !== ''

  const glyph = (key: string, variant: 'key' | 'key-number' | 'key-modifier', size: 'key' | 'key-sm' = 'key') => (
    <Key key={key} type="button" variant={variant} size={size} aria-label={key} data-key={variant} data-glyph={key} disabled={disabled} className="flex-2" onPress={() => press(key)}>
      <span aria-hidden="true" className="type-key">
        {key}
      </span>
    </Key>
  )

  return (
    <div ref={ref} data-slot="hangul-keyboard" data-hangul-keyboard="" role="group" aria-label={labels.group} className={cn('flex w-full flex-col gap-1 rounded-3xl bg-keyboard p-2', className)}>
      {toolbar === undefined ? null : <div className="flex items-center gap-2 pb-1">{toolbar}</div>}
      <div className="flex gap-1">{HANGUL_NUMBER_ROW.map((key) => glyph(key, 'key-number', 'key-sm'))}</div>
      <div className="flex gap-1">{rows[0]!.map((key) => glyph(key, 'key'))}</div>
      <div className="flex gap-1">
        <span aria-hidden="true" className="flex-1" />
        {rows[1]!.map((key) => glyph(key, 'key'))}
        <span aria-hidden="true" className="flex-1" />
      </div>
      <div className="flex gap-1">
        <Key
          type="button"
          variant={shifted ? 'key-on' : 'key-modifier'}
          size="key"
          aria-label={labels.shift}
          aria-pressed={shifted}
          data-key="key-modifier"
          disabled={disabled}
          className="flex-3"
          onPress={() => {
            haptic('tick')
            setShifted(!shifted)
          }}
        >
          <ArrowBigUpIcon aria-hidden="true" />
        </Key>
        {rows[2]!.map((key) => glyph(key, 'key'))}
        <Button
          type="button"
          variant="key-modifier"
          size="key"
          aria-label={labels.erase}
          data-key="key-modifier"
          data-hit="none"
          disabled={disabled}
          className="relative flex-3"
          onPointerDown={(event: PointerEvent) => {
            keepFocus(event)
            if (disabled || event.button !== 0) return
            erase()
            stopErasing()
            holdTimer.current = window.setTimeout(() => {
              repeatTimer.current = window.setInterval(erase, ERASE_REPEAT_MS)
            }, ERASE_HOLD_MS)
          }}
          onPointerUp={stopErasing}
          onPointerCancel={stopErasing}
          onPointerLeave={stopErasing}
          onClick={(event: MouseEvent) => {
            if (event.detail === 0 && !disabled) erase()
          }}
        >
          <DeleteIcon aria-hidden="true" />
        </Button>
      </div>
      <div className="flex gap-1">
        {glyph(',', 'key-modifier')}
        <Key type="button" variant="key" size="key" aria-label={labels.space} data-key="key" disabled={disabled} className="flex-12" onPress={() => press(' ')}>
          <span aria-hidden="true" lang="ko" className="type-meta">
            {labels.spaceName}
          </span>
        </Key>
        {glyph('.', 'key-modifier')}
        <Key
          type="button"
          variant="key-modifier"
          size="key"
          aria-label={labels.enter}
          data-key="key-modifier"
          disabled={disabled || !hasText}
          className="flex-4"
          onPress={() => {
            haptic('tick')
            onEnter()
          }}
        >
          <CornerDownLeftIcon aria-hidden="true" />
        </Key>
      </div>
    </div>
  )
}
