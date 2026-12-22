import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Toggle } from '@/components/ui/toggle'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { FocusPageShell, SectionSurface } from '@/shared/ui'

import type { QuestionReportReason } from '../data/exam-reports'
import type { AttemptAnnotations, HighlightTone } from '../domain/exam-annotations'
import { hasSharedContext, type AnswerValue, type AttemptMode } from '../domain/exam-model'
import { hasRubyAnnotations } from '../domain/exam-script'

import { AttemptFooter, AttemptTopBar, type AttemptMenuProps, type AttemptTopBarProps } from './exam-attempt-bars'
import { AttemptQuestionCard } from './exam-attempt-card'
import { AttemptDialogs, SaveLine, type AttemptNoteTarget, type AttemptQuestion, type SaveState } from './exam-attempt-dialogs'
import { ExamDeviceDialog, type ExamDeviceDialogProps } from './exam-device-dialog'
import { ExamAudio, type AudioStatus } from './exam-audio'
import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamPalette, type PaletteCell } from './exam-palette'
import { ExamContextSheet, ExamRoomPanes, RoomShortcuts } from './exam-room'
import { ExamRubyProvider } from './exam-text'

export type { AttemptQuestion, SaveState } from './exam-attempt-dialogs'

export interface ExamAttemptViewProps {
  status: 'loading' | 'error' | 'ready'
  errorReason?: 'not-downloaded' | 'failed'
  online: boolean
  onRetry?: () => void
  trialScope: string | null
  mode: AttemptMode
  interaction: 'check' | 'save'
  locked?: boolean
  device?: ExamDeviceDialogProps
  confirm: 'submit' | 'exit' | null
  onConfirmChange: (confirm: 'submit' | 'exit' | null) => void
  top: Omit<AttemptTopBarProps, 'submitPrimary' | 'onExit' | 'onSubmit'>
  menu: Omit<AttemptMenuProps, 'bookmarked' | 'onToggleBookmark' | 'onNote' | 'hasNote' | 'canClear' | 'onClear' | 'onReport'>
  question: AttemptQuestion | null
  questions?: readonly AttemptQuestion[]
  index: number
  total: number
  canPrevious?: boolean
  canNext?: boolean
  position?: string
  cells: readonly PaletteCell[]
  paletteHeading: string
  summary: string
  onGoTo: (index: number) => void
  onPrevious?: () => void
  onNext?: () => void
  onAnswer: (answer: AnswerValue | null, ref?: string) => void
  onToggleBookmark: (ref?: string) => void
  onSaveNote: (note: string, ref?: string) => Promise<void>
  onReportQuestion?: (ref: string, reason: QuestionReportReason, detail: string) => Promise<void>
  annotations?: {
    data: AttemptAnnotations
    onToggleEliminated: (questionRef: string, optionIndex: number) => void
    onAddHighlight: (scopeKey: string, start: number, end: number, tone: HighlightTone) => void
    onRemoveHighlight: (scopeKey: string, id: string) => void
  }
  onCheck: (ref?: string) => void
  checking: boolean
  checkingRef?: string | null
  checkError: string | null
  save: SaveState
  warning: string | null
  mediaUrls: Readonly<Record<string, string>>
  audio: {
    mediaId: string
    src: string | undefined
    startSeconds: number | undefined
    resumeSeconds?: number
    rate: number
    rates?: readonly number[]
    onRateChange?: (rate: number) => void
    unavailable?: boolean
    allowScrub?: boolean
    allowLoop?: boolean
    playThrough?: boolean
    offlineReady?: boolean
    onRetry?: () => void
    autoplay: boolean
    onStatusChange?: (status: AudioStatus) => void
    onDurationReady?: (durationSeconds: number) => void
    onPositionChange?: (seconds: number, immediate: boolean) => void
  } | null
  unanswered: number
  onSubmitConfirmed: () => void
  submitError: string | null
  onExitConfirmed: () => void
}

function answeredProgress(cells: readonly PaletteCell[], total: number, unanswered: number): number {
  if (cells.length > 0) {
    const answered = cells.filter((cell) => cell.state !== 'empty').length
    return Math.min(100, Math.max(0, Math.round((answered / cells.length) * 100)))
  }
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round(((total - unanswered) / total) * 100)))
}

export function ExamAttemptView(props: ExamAttemptViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [showRuby, setShowRuby] = useState(true)
  const [noteTarget, setNoteTarget] = useState<AttemptNoteTarget | null>(null)
  const [reportTarget, setReportTarget] = useState<{ ref: string; number: number } | null>(null)
  const { question, mode, confirm, onConfirmChange: setConfirm } = props

  if (props.status !== 'ready' || question === null) {
    return (
      <FocusPageShell slot="exam-attempt-shell" width="narrow" mainPart="focusmain" mainClassName="gap-6">
        <SectionSurface className="p-5 md:p-6">
          {props.status === 'error' || (props.status === 'ready' && question === null) ? (
            <ExamLoadError title="exam.attempt.errorTitle" online={props.online} description={props.errorReason === 'not-downloaded' ? t('exam.attempt.notDownloaded') : undefined} onRetry={props.onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </FocusPageShell>
    )
  }

  const items = props.questions !== undefined && props.questions.length > 0 ? props.questions : [question]
  const multi = items.length > 1
  const roomLocked = props.locked === true
  const { group } = question.step
  const shared = hasSharedContext(group, props.mediaUrls)
  const options = question.step.question.type === 'mcq' ? question.step.question.options.length : 0
  const answeredPercent = answeredProgress(props.cells, props.total, props.unanswered)
  const jump = (index: number) => {
    setPaletteOpen(false)
    props.onGoTo(index)
  }
  const openNote = (item: AttemptQuestion) => setNoteTarget({ ref: item.step.question.ref, number: item.step.question.number, note: item.note })
  const menuItem = items[0] ?? question
  const menuRef = multi ? menuItem.step.question.ref : undefined
  const menu: AttemptMenuProps = {
    ...props.menu,
    canClear: menuItem.answer !== null && !roomLocked && !menuItem.checked,
    onClear: () => (menuRef === undefined ? props.onAnswer(null) : props.onAnswer(null, menuRef)),
    bookmarked: menuItem.bookmarked,
    onToggleBookmark: () => (menuRef === undefined ? props.onToggleBookmark() : props.onToggleBookmark(menuRef)),
    onNote: () => openNote(menuItem),
    hasNote: menuItem.note !== '',
    onReport: props.onReportQuestion === undefined ? undefined : () => setReportTarget({ ref: menuItem.step.question.ref, number: menuItem.step.question.number }),
  }
  const passageScope = `group:${group.ref}`
  const passageHighlights = props.annotations?.data.highlights[passageScope]
  const onAddHighlight = props.annotations === undefined ? undefined : (start: number, end: number, tone: HighlightTone) => props.annotations?.onAddHighlight(passageScope, start, end, tone)
  const onRemoveHighlight = props.annotations === undefined ? undefined : (id: string) => props.annotations?.onRemoveHighlight(passageScope, id)
  const onPrev = props.onPrevious ?? (() => props.onGoTo(props.index - 1))
  const onNext = props.onNext ?? (() => props.onGoTo(props.index + 1))
  const allowPrev = props.canPrevious ?? props.index > 0
  const allowNext = props.canNext ?? props.index < props.total - 1
  const rail = (
    <>
      <ExamPalette cells={props.cells} current={props.index} onJump={jump} heading={props.paletteHeading} headingEnd={<SaveLine save={props.save} />} />
      <RoomShortcuts options={options} />
    </>
  )
  const audioBar =
    props.audio === null ? null : (
      <ExamAudio
        key={props.audio.playThrough === true ? props.audio.mediaId : `${props.audio.mediaId}:${props.audio.startSeconds ?? 0}`}
        src={props.audio.src}
        startSeconds={props.audio.startSeconds}
        resumeSeconds={props.audio.resumeSeconds}
        rate={props.audio.rate}
        rates={props.audio.rates}
        onRateChange={props.audio.onRateChange}
        autoplay={props.audio.autoplay}
        paused={props.audio.playThrough !== true && (confirm === 'exit' || confirm === 'submit')}
        unavailable={props.audio.unavailable}
        allowScrub={props.audio.allowScrub}
        allowLoop={props.audio.allowLoop}
        playThrough={props.audio.playThrough}
        offlineReady={props.audio.offlineReady}
        compact
        onRetry={props.audio.onRetry}
        onStatusChange={props.audio.onStatusChange}
        onDurationReady={props.audio.onDurationReady}
        onPositionChange={props.audio.onPositionChange}
      />
    )
  const stepKey = multi ? group.ref : question.step.question.ref
  const hasRuby =
    hasRubyAnnotations(group.instruction) ||
    hasRubyAnnotations(group.body) ||
    items.some(
      (item) =>
        hasRubyAnnotations(item.step.question.prompt) ||
        item.step.question.options.some((option) => hasRubyAnnotations(option.body)),
    )
  const rubyToggle = hasRuby ? (
    <Toggle size="sm" pressed={showRuby} onPressedChange={setShowRuby} aria-label={t('exam.ruby.toggleAria')}>
      {t('exam.ruby.toggle')}
    </Toggle>
  ) : null

  return (
    <ExamRubyProvider showRuby={showRuby}>
      <FocusPageShell
        slot="exam-attempt-shell"
        width="wide"
        mainPart="focusmain"
        mainClassName="max-w-none px-0 pt-0 pb-0 md:px-0 md:pt-0 md:pb-0 lg:min-h-0"
        topBar={
          <>
            <AttemptTopBar {...props.top} audio={audioBar} rubyToggle={rubyToggle} progress={answeredPercent} progressLabel={props.summary} submitPrimary={mode === 'mock'} onSubmit={() => setConfirm('submit')} onExit={() => setConfirm('exit')} />
            {props.trialScope === null ? null : (
              <div className="border-b border-border bg-surface-raised">
                <p className="mx-auto w-full max-w-360 px-4 py-2 text-pretty type-meta text-muted-foreground md:px-6">
                  <span className="type-label text-foreground">{props.trialScope}</span>
                  {`\u00A0· ${glueLastWord(t('exam.trial.note'))}`}
                </p>
              </div>
            )}
          </>
        }
        bottomBar={
          <AttemptFooter
            index={props.index}
            total={props.total}
            canPrevious={props.canPrevious}
            canNext={props.canNext}
            summary={props.summary}
            position={props.position ?? t('exam.attempt.position', { number: props.index + 1, total: props.total })}
            onPrevious={onPrev}
            onNext={onNext}
            onPalette={() => setPaletteOpen(true)}
          />
        }
      >
        <p aria-live="assertive" className="sr-only type-meta">{props.warning ?? ''}</p>
        <ExamRoomPanes
          context={shared ? <ExamContextSheet group={group} mediaUrls={props.mediaUrls} highlights={passageHighlights} onAddHighlight={onAddHighlight} onRemoveHighlight={onRemoveHighlight} /> : null}
          contextKey={shared ? group.ref : null}
          questionKey={stepKey}
          activeRef={question.step.question.ref}
          rail={rail}
          railLabel={props.paletteHeading}
          onSwipePrevious={allowPrev ? onPrev : undefined}
          onSwipeNext={allowNext ? onNext : undefined}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stepKey}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
              className="flex flex-col gap-6"
            >
              <AttemptQuestionCard
                interaction={props.interaction}
                items={items}
                question={question}
                shared={shared}
                roomLocked={roomLocked}
                checking={props.checking}
                checkingRef={props.checkingRef}
                mediaUrls={props.mediaUrls}
                toolsTrailing={
                  <div className="shrink-0 lg:hidden">
                    <SaveLine save={props.save} />
                  </div>
                }
                menu={menu}
                annotations={props.annotations}
                onAnswer={props.onAnswer}
                onToggleBookmark={props.onToggleBookmark}
                onOpenNote={openNote}
                onCheck={props.onCheck}
              />
            </motion.div>
          </AnimatePresence>
          {props.checkError === null ? null : (
            <Alert variant="destructive">
              <AlertDescription>{props.checkError}</AlertDescription>
            </Alert>
          )}
          {props.submitError === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>{t('exam.attempt.submit')}</AlertTitle>
              <AlertDescription>{props.submitError}</AlertDescription>
            </Alert>
          )}
        </ExamRoomPanes>
        <AttemptDialogs
          mode={mode}
          paletteOpen={paletteOpen}
          onPaletteOpenChange={setPaletteOpen}
          cells={props.cells}
          current={props.index}
          summary={props.summary}
          onJump={jump}
          noteTarget={noteTarget}
          onCloseNote={() => setNoteTarget(null)}
          onSaveNote={(note) => (noteTarget === null ? Promise.resolve() : multi ? props.onSaveNote(note, noteTarget.ref) : props.onSaveNote(note))}
          reportTarget={reportTarget}
          onCloseReport={() => setReportTarget(null)}
          onSubmitReport={
            props.onReportQuestion === undefined
              ? undefined
              : (reason, detail) => (reportTarget === null ? Promise.resolve() : props.onReportQuestion!(reportTarget.ref, reason, detail))
          }
          confirm={confirm}
          onConfirmChange={setConfirm}
          unanswered={props.unanswered}
          onSubmitConfirmed={props.onSubmitConfirmed}
          onExitConfirmed={props.onExitConfirmed}
        />
        {props.device === undefined ? null : <ExamDeviceDialog {...props.device} />}
      </FocusPageShell>
    </ExamRubyProvider>
  )
}
