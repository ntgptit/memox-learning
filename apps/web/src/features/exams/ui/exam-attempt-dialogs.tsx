import { CheckIcon, WifiOffIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import type { QuestionReportReason } from '../data/exam-reports'
import type { AnswerValue, AttemptMode, QuestionStep, Revealed } from '../domain/exam-model'

import { ExamNoteDialog } from './exam-note-dialog'
import { ExamPalette, type PaletteCell } from './exam-palette'
import { ExamSolution } from './exam-question'
import { ExamReportDialog } from './exam-report-dialog'

export type SaveState = { status: 'saved' } | { status: 'saving'; count: number } | { status: 'unsaved'; count: number }

export interface AttemptQuestion {
  step: QuestionStep
  answer: AnswerValue | null
  checked: boolean
  isCorrect: boolean | null
  revealed: Revealed | null
  bookmarked: boolean
  note: string
}

export interface AttemptNoteTarget {
  ref: string
  number: number
  note: string
}

export function SaveLine({ save }: { save: SaveState }) {
  const t = useT()
  if (save.status === 'saved') {
    return (
      <p className="flex items-center gap-2 type-meta text-muted-foreground">
        <CheckIcon aria-hidden="true" className="size-4 text-success" />
        {t('exam.attempt.saved')}
      </p>
    )
  }
  return (
    <p className="flex items-center gap-2 type-meta text-muted-foreground">
      {save.status === 'saving' ? <Spinner aria-hidden="true" /> : <WifiOffIcon aria-hidden="true" className="size-4 text-destructive" />}
      {save.status === 'saving' ? t('exam.attempt.saving', { count: save.count }) : t('exam.attempt.unsaved', { count: save.count })}
    </p>
  )
}

export function Feedback({ question, showTranscript = true, transcriptOverride }: { question: AttemptQuestion; showTranscript?: boolean; transcriptOverride?: string }) {
  const t = useT()
  const reduced = useReducedMotion()
  if (!question.checked || question.revealed === null) return null
  const transcript = transcriptOverride !== undefined ? transcriptOverride : showTranscript ? question.revealed.transcript : ''
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.2 }}
      className="flex flex-col gap-4"
      aria-live="polite"
    >
      <p className={question.isCorrect === true ? 'type-item text-success' : 'type-item text-destructive'}>
        {question.isCorrect === true ? t('exam.question.resultRight') : t('exam.question.resultWrong')}
      </p>
      <ExamSolution explanation={question.revealed.explanation} transcript={transcript} note={question.note === '' ? null : question.note} />
    </motion.div>
  )
}

export interface AttemptDialogsProps {
  mode: AttemptMode
  paletteOpen: boolean
  onPaletteOpenChange: (open: boolean) => void
  cells: readonly PaletteCell[]
  current: number
  summary: string
  onJump: (index: number) => void
  noteTarget: AttemptNoteTarget | null
  onCloseNote: () => void
  onSaveNote: (note: string) => Promise<void>
  reportTarget?: { ref: string; number: number } | null
  onCloseReport?: () => void
  onSubmitReport?: (reason: QuestionReportReason, detail: string) => Promise<void>
  confirm: 'submit' | 'exit' | null
  onConfirmChange: (confirm: 'submit' | 'exit' | null) => void
  unanswered: number
  onSubmitConfirmed: () => void
  onExitConfirmed: () => void
}

export function AttemptDialogs({
  mode,
  paletteOpen,
  onPaletteOpenChange,
  cells,
  current,
  summary,
  onJump,
  noteTarget,
  onCloseNote,
  onSaveNote,
  reportTarget = null,
  onCloseReport,
  onSubmitReport,
  confirm,
  onConfirmChange,
  unanswered,
  onSubmitConfirmed,
  onExitConfirmed,
}: AttemptDialogsProps) {
  const t = useT()
  return (
    <>
      <Sheet open={paletteOpen} onOpenChange={onPaletteOpenChange}>
        <SheetContent side="bottom" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{t('exam.palette.title')}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <ExamPalette cells={cells} current={current} onJump={onJump} heading={summary} roomy />
          </SheetBody>
        </SheetContent>
      </Sheet>
      <ExamNoteDialog
        number={noteTarget?.number ?? null}
        initial={noteTarget?.note ?? ''}
        onOpenChange={(open) => !open && onCloseNote()}
        onSave={onSaveNote}
      />
      {onSubmitReport === undefined || onCloseReport === undefined ? null : (
        <ExamReportDialog number={reportTarget?.number ?? null} onOpenChange={(open) => !open && onCloseReport()} onSubmit={onSubmitReport} />
      )}
      <ConfirmDialog
        open={confirm === 'submit'}
        onOpenChange={(open) => !open && onConfirmChange(null)}
        title={t('exam.attempt.submitTitle')}
        description={unanswered > 0 ? t('exam.attempt.submitUnanswered', { count: unanswered }) : t('exam.attempt.submitBody')}
        confirmLabel={t('exam.attempt.submit')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          onConfirmChange(null)
          onSubmitConfirmed()
        }}
      />
      <ConfirmDialog
        open={confirm === 'exit'}
        onOpenChange={(open) => !open && onConfirmChange(null)}
        title={t('exam.attempt.exitTitle')}
        description={mode === 'mock' ? t('exam.attempt.exitMock') : t('exam.attempt.exitPractice')}
        confirmLabel={t('exam.attempt.exitConfirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          onConfirmChange(null)
          onExitConfirmed()
        }}
      />
    </>
  )
}
