import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export interface ExamDeviceDialogProps {
  open: boolean
  checking: boolean
  onRetry: () => void
  onLeave: () => void
}

export function ExamDeviceDialog({ open, checking, onRetry, onLeave }: ExamDeviceDialogProps) {
  const t = useT()
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('exam.device.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('exam.device.body')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={onLeave}>
            {t('exam.device.leave')}
          </Button>
          <Button disabled={checking} onClick={onRetry}>
            {checking ? <Spinner data-icon="inline-start" /> : null}
            {t('exam.device.retry')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
