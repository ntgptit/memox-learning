import { useId, useState } from 'react'

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { useT } from '@/shared/hooks/use-t'

export function CheckHintDialog({ open, actionLabel, onLater, onStart }: { open: boolean; actionLabel: string | null; onLater: () => void; onStart: (never: boolean) => void }) {
  const t = useT()
  const id = useId()
  const [never, setNever] = useState(false)
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('review.checkHint.title')}</AlertDialogTitle>
          <AlertDialogDescription>{actionLabel === null ? t('review.checkHint.body') : t('review.checkHint.bodyAction', { action: actionLabel })}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field orientation="horizontal">
          <Checkbox id={id} checked={never} onCheckedChange={(checked) => setNever(checked === true)} />
          <Label htmlFor={id}>{t('review.checkHint.never')}</Label>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onLater}>{t('review.checkHint.later')}</AlertDialogCancel>
          <AlertDialogAction onClick={() => onStart(never)}>{t('review.checkHint.start')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
