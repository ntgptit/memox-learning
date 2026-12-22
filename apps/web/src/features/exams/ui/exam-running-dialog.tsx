import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertDialog, AlertDialogBody, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export interface ExamRunningDialogProps {
  open: boolean
  canRestart: boolean
  pending: boolean
  error: string | null
  onCancel: () => void
  onResume: () => void
  onRestart: () => void
}

export function ExamRunningDialog({ open, canRestart, pending, error, onCancel, onResume, onRestart }: ExamRunningDialogProps) {
  const t = useT()
  return (
    <AlertDialog open={open} onOpenChange={(next: boolean) => !next && !pending && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('exam.running.title')}</AlertDialogTitle>
          <AlertDialogDescription>{canRestart ? t('exam.running.body') : t('exam.running.assignedBody')}</AlertDialogDescription>
        </AlertDialogHeader>
        {error === null ? null : (
          <AlertDialogBody>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </AlertDialogBody>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('common.cancel')}</AlertDialogCancel>
          {canRestart ? (
            <Button variant="destructive" disabled={pending} onClick={onRestart}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('exam.running.restart')}
            </Button>
          ) : null}
          <Button disabled={pending} onClick={onResume}>
            {t('exam.attempt.resume')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
