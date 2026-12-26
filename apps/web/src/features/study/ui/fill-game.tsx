import { ChevronRightIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useCardFontStyle } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import { useVirtualKeyboard } from '@/shared/hooks/use-virtual-keyboard'
import { useVisualViewportHeight } from '@/shared/hooks/use-visual-viewport-height'
import { isKoreanLanguage } from '@/shared/lib/hangul-input'
import type { KeyboardMode } from '@/shared/lib/keyboard-mode'
import { ANSWER_ANIMATION_CLASS, answerHaptic, type AnswerResult } from '@/shared/lib/answer-feedback'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, HangulKeyboard, HangulKeyboardToggle, sectionSurfaceClassName, SrsMaturityBadge, type SrsMaturityIndex } from '@/shared/ui'

import type { FillResolution, FillTextSegment } from '../domain/fill-answer'
import type { SessionCard } from '../domain/session-card'
import { FillFeedbackDock } from './fill-feedback-dock'
import { GameCard, GameCardMeaning } from './game-card'

export interface FillGameProps {
  card: SessionCard
  deckName: string | null
  position: string
  label: string
  check: (typed: string) => boolean
  wrongParts: (typed: string) => FillTextSegment[]
  onResolve: (resolution: FillResolution) => void
  onRight: (done: () => void) => void
  onBusyChange: (busy: boolean) => void
  keyboardMode: KeyboardMode | null
  onShown?: (() => void) | undefined
  onForget?: (() => void) | undefined
  onSpeak?: (() => void) | undefined
  onEdit?: (() => void) | undefined
  maturity?: { index: SrsMaturityIndex; label: string } | undefined
}

type Phase = { kind: 'typing' } | { kind: 'wrong'; typed: string } | { kind: 'revealed' } | { kind: 'right' }

export function FillGame({ card, deckName, position, label, check, wrongParts, onResolve, onRight, onBusyChange, keyboardMode, onShown, onForget, onSpeak, onEdit, maturity }: FillGameProps) {
  const t = useT()
  const inputId = useId()
  const [typed, setTyped] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'typing' })
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [focused, setFocused] = useState(false)
  const wordStyle = useCardFontStyle(card.front.lang)
  const inputRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const keysRef = useRef<HTMLDivElement>(null)
  const keyboard = useVirtualKeyboard(keyboardMode, isKoreanLanguage(card.front.lang))
  const [keysHeight, setKeysHeight] = useState<number | null>(null)
  const docked = keyboard.isOpen
  const typingWithKeys = docked && phase.kind === 'typing'
  useVisualViewportHeight(!docked && phase.kind === 'typing' && focused)
  useEffect(() => {
    if (typingWithKeys) keysRef.current?.scrollIntoView({ block: 'nearest' })
  }, [typingWithKeys])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (phase.kind !== 'typing' || typed.trim() === '') return
    setKeysHeight(keysRef.current?.offsetHeight ?? null)
    if (check(typed)) {
      setPhase({ kind: 'right' })
      setResult('correct')
      answerHaptic('correct')
      onBusyChange(true)
      onResolve('typed_correct')
      onRight(() => onBusyChange(false))
      return
    }
    setPhase({ kind: 'wrong', typed })
    setResult('wrong')
    answerHaptic('wrong')
    onShown?.()
  }

  const reveal = () => {
    setKeysHeight(keysRef.current?.offsetHeight ?? null)
    setPhase({ kind: 'revealed' })
    onShown?.()
  }

  const again = (resolution: FillResolution) => {
    onResolve(resolution)
    setTyped('')
    setPhase({ kind: 'typing' })
    setResult(null)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }
  const retry = () => again(phase.kind === 'wrong' ? 'typed_wrong_then_retry' : 'revealed')

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    keyboard.onFieldKeyDown(event)
    if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault()
  }

  const wordShown = phase.kind === 'wrong' || phase.kind === 'revealed'
  const fieldShown = docked || phase.kind === 'typing' || phase.kind === 'right'
  const toggle = (open: boolean, className?: string) => (
    <HangulKeyboardToggle open={open} onToggle={keyboard.toggle} fieldRef={inputRef} label={t(open ? 'study.fill.keyboard.hide' : 'study.fill.keyboard.show')} className={className} />
  )
  const wrongDetail =
    phase.kind === 'wrong' ? (
      <>
        <p lang={card.front.lang} style={wordStyle} className="break-keep text-foreground text-scaled-lg">
          {wrongParts(phase.typed).map((segment, index) => (
            <span key={index} className={cn(segment.wrong && 'text-destructive underline decoration-2 underline-offset-4')}>
              {segment.text}
            </span>
          ))}
        </p>
        <p className="text-muted-foreground type-meta">
          {t('study.fill.expected')}{' '}
          <span lang={card.front.lang} style={wordStyle} className="break-keep text-foreground type-card-meaning">
            {card.front.text}
          </span>
        </p>
      </>
    ) : null
  const forgetButton = onForget === undefined ? null : (
    <Button type="button" variant="ghost" onClick={onForget}>
      {t('study.forget.button')}
    </Button>
  )

  let dock: ReactNode = null
  if (docked && phase.kind === 'typing') {
    dock = (
      <HangulKeyboard
        ref={keysRef}
        value={typed}
        onChange={setTyped}
        onEnter={() => formRef.current?.requestSubmit()}
        fieldRef={inputRef}
        labels={{
          group: t('study.fill.keyboard.label'),
          shift: t('study.fill.keyboard.shift'),
          erase: t('study.fill.keyboard.erase'),
          space: t('study.fill.keyboard.space'),
          spaceName: t('study.fill.keyboard.spaceName'),
          enter: t('study.fill.keyboard.enter'),
        }}
        toolbar={
          <>
            {toggle(true)}
            <Button type="button" variant="outline" className="min-w-max flex-4" onClick={reveal}>
              {t('study.fill.reveal')}
            </Button>
            <Button type="submit" className="min-w-max flex-6" disabled={typed.trim() === ''}>
              {t('study.fill.check')}
            </Button>
          </>
        }
      />
    )
  } else if (docked && phase.kind === 'right') {
    dock = <FillFeedbackDock kind="correct" minHeight={keysHeight} />
  } else if (docked && wordShown) {
    dock = (
      <FillFeedbackDock
        kind={phase.kind}
        minHeight={keysHeight}
        actions={
          <>
            {phase.kind === 'wrong' ? (
              <Button type="button" variant="outline" className="min-w-max flex-4" onClick={() => onResolve('typed_wrong_then_i_was_right')}>
                {t('study.fill.iWasRight')}
              </Button>
            ) : null}
            <Button type="button" className="min-w-max flex-6" onClick={retry}>
              {t('study.fill.retry')}
            </Button>
          </>
        }
      >
        {wrongDetail}
        {forgetButton}
      </FillFeedbackDock>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <p data-part="focusmain/meta" className="text-muted-foreground type-label">{position}</p>
        {maturity === undefined ? null : <SrsMaturityBadge index={maturity.index} label={maturity.label} size="sm" />}
      </div>
      <GameCard size="game" deckName={deckName} onSpeak={wordShown ? onSpeak : undefined} onEdit={onEdit}>
        <GameCardMeaning face={card.back} divided={false} />
        {phase.kind === 'revealed' ? (
          <div className="mt-2 mb-auto border-t border-dashed border-object-line pt-3 md:mt-5 md:pt-4">
            <p lang={card.front.lang} dir={card.front.dir} style={wordStyle} className="break-keep text-object-foreground type-card-meaning">
              {card.front.text}
            </p>
          </div>
        ) : null}
      </GameCard>
      {phase.kind === 'wrong' && !docked ? (
        <div role="status" data-answer={result ?? undefined} className={cn('flex w-full max-w-155 flex-col gap-2 rounded-3xl border border-destructive/25 bg-destructive-muted px-5 py-4 text-center shadow-card-rest', result === 'wrong' && ANSWER_ANIMATION_CLASS.wrong)}>
          <p className="text-destructive type-label">{t('study.fill.wrong')}</p>
          {wrongDetail}
        </div>
      ) : null}
      {fieldShown ? (
        <form
          ref={formRef}
          data-slot={docked ? undefined : 'section-surface'}
          data-surface={docked ? undefined : 'raised'}
          onSubmit={submit}
          className={cn('flex w-full max-w-155 flex-col items-center', docked ? 'flex-1 gap-3' : sectionSurfaceClassName({ className: 'gap-5 p-5 md:p-6' }))}
        >
          <div
            data-slot={docked ? 'section-surface' : undefined}
            data-surface={docked ? 'raised' : undefined}
            className={cn('w-full', docked && sectionSurfaceClassName({ density: 'compact', radius: 'lg' }))}
          >
            <Field data-part="focusmain/field" data-answer={result ?? undefined} className={cn('w-full', result !== null && ANSWER_ANIMATION_CLASS[result])}>
              <FieldLabel data-part="focusmain/field/fl" htmlFor={inputId} className={cn(docked && 'sr-only')}>
                {label}
              </FieldLabel>
              <Input
                ref={inputRef}
                id={inputId}
                className="text-center"
                lang={card.front.lang}
                dir={card.front.dir}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={onKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                inputMode={keyboard.inputMode}
                placeholder={t('study.fill.placeholder')}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                readOnly={phase.kind !== 'typing'}
              />
            </Field>
          </div>
          {docked ? (
            <div className="mt-auto w-full">{dock}</div>
          ) : (
            <ActionGroup data-part="focusmain/cl" className="justify-center">
              {keyboard.available ? toggle(false) : null}
              <Button data-part="focusmain/cl/btn" type="button" variant="outline" disabled={phase.kind === 'right'} onClick={reveal}>
                {t('study.fill.reveal')}
              </Button>
              <Button data-part="focusmain/cl/btn-2" type="submit" disabled={phase.kind === 'right' || typed.trim() === ''}>
                {t('study.fill.check')}
              </Button>
            </ActionGroup>
          )}
          <p role="status" className="sr-only type-meta">
            {phase.kind === 'right' ? t('study.fill.correct') : ''}
          </p>
        </form>
      ) : (
        <div className="flex w-full max-w-155 flex-col items-center gap-1.5">
          <ActionGroup className="justify-center">
            {phase.kind === 'wrong' ? (
              <Button variant="outline" onClick={() => onResolve('typed_wrong_then_i_was_right')}>
                {t('study.fill.iWasRight')}
              </Button>
            ) : null}
            <Button onClick={retry}>
              {t('study.fill.retry')}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </ActionGroup>
          {forgetButton}
        </div>
      )}
    </>
  )
}
