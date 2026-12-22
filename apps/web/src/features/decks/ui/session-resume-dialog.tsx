import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import type { ResumableSessionSummary } from '@/features/study'
import { clampPercent } from '@/shared/lib/percent'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  AppLink,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('resume.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>
            {summary === null ? null : t('resume.description', { deck: summary.deckName, step: summary.stepLabel, percent: summary.learningPercent })}
          </ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        {summary === null ? null : (
          <ResponsiveOverlayBody>
            <Progress value={clampPercent(summary.learningPercent)} size="sm" aria-label={t('resume.summary', { deck: summary.deckName, step: summary.stepLabel, percent: summary.learningPercent })} />
          </ResponsiveOverlayBody>
        )}
        <ResponsiveOverlayFooter>
          <ActionGroup className="sm:justify-end">
            <Button variant="outline" disabled={pending} onClick={onRestart}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('resume.restart')}
            </Button>
            <AppLink to="/decks/$deckId/learn" params={{ deckId }} search={{ session: 'continue' }} className={buttonVariants()}>
              {t('resume.continue')}
            </AppLink>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
