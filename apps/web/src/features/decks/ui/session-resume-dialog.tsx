import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import type { ResumableSessionSummary } from '@/features/study'
import { clampPercent } from '@/shared/lib/percent'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

export interface SessionResumeDialogProps {
  open: boolean
  onOpenChange: (open: boolean, details?: unknown) => void
  deckId: string
  summary: ResumableSessionSummary | null
  pending: boolean
  onRestart: () => void
}

export function SessionResumeDialog({ open, onOpenChange, deckId, summary, pending, onRestart }: SessionResumeDialogProps) {
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('resume.title')}</DialogTitle>
          <DialogDescription>
            {summary === null ? null : t('resume.description', { deck: summary.deckName, step: summary.stepLabel, percent: summary.learningPercent })}
          </DialogDescription>
        </DialogHeader>
        {summary === null ? null : <Progress value={clampPercent(summary.learningPercent)} size="sm" aria-label={t('resume.summary', { deck: summary.deckName, step: summary.stepLabel, percent: summary.learningPercent })} />}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onRestart}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('resume.restart')}
          </Button>
          <AppLink to="/decks/$deckId/learn" params={{ deckId }} search={{ session: 'continue' }} className={buttonVariants()}>
            {t('resume.continue')}
          </AppLink>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
