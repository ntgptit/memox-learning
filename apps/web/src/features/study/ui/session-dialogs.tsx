import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useT } from '@/shared/hooks/use-t'

import type { ResumableSessionSummary } from './session-resume-dialog'

export function SessionResumeDialog({ summary, onContinue, onRestart }: { summary: ResumableSessionSummary | null; onContinue: () => void; onRestart: () => void }) {
  const t = useT()
  return (
    <AlertDialog open={summary !== null}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('resume.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {summary === null ? null : t('resume.description', { deck: summary.deckName, step: summary.stepLabel, percent: summary.learningPercent })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onRestart}>{t('resume.restart')}</AlertDialogCancel>
          <AlertDialogAction onClick={onContinue}>{t('resume.continue')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function SessionElsewhereDialog({ change, onKeepHere, onUseNew, onExit }: { change: 'foreign' | 'finished' | null; onKeepHere: () => void; onUseNew: () => void; onExit: () => void }) {
  const t = useT()
  return (
    <AlertDialog open={change !== null}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(change === 'finished' ? 'study.elsewhere.finished.title' : 'study.elsewhere.foreign.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t(change === 'finished' ? 'study.elsewhere.finished.body' : 'study.elsewhere.foreign.body')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {change === 'finished' ? (
            <>
              <AlertDialogCancel onClick={onExit}>{t('study.elsewhere.exit')}</AlertDialogCancel>
              <AlertDialogAction onClick={onUseNew}>{t('study.complete.continue')}</AlertDialogAction>
            </>
          ) : (
            <>
              <AlertDialogCancel onClick={onKeepHere}>{t('study.elsewhere.keepHere')}</AlertDialogCancel>
              <AlertDialogAction onClick={onUseNew}>{t('study.elsewhere.useNew')}</AlertDialogAction>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
