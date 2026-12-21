import type { FormEvent, ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'

export interface FormSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  submitLabel: string
  submitDisabled: boolean
  pending: boolean
  onSubmit: () => void
  children: ReactNode
}

export function FormSheet({ open, onOpenChange, title, description, submitLabel, submitDisabled, pending, onSubmit, children }: FormSheetProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  const form = (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      {children}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" className="max-md:hidden" onClick={() => onOpenChange(false)}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" size="lg" className="max-md:w-full" disabled={submitDisabled || pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {form}
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-4 pb-4">{form}</div>
      </SheetContent>
    </Sheet>
  )
}
