import type { FormEvent, ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{title}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{description}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <form noValidate onSubmit={submit} className="flex min-h-0 min-w-0 flex-col gap-6">
          <ResponsiveOverlayBody>{children}</ResponsiveOverlayBody>
          <ResponsiveOverlayFooter>
            <ActionGroup className="sm:justify-end">
              <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={submitDisabled || pending}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                {submitLabel}
              </Button>
            </ActionGroup>
          </ResponsiveOverlayFooter>
        </form>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
