import { useRef, type ReactNode } from 'react'

import { DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup } from '@/shared/ui'

const widths = {
  compact: 'sm:max-w-xl',
  form: 'sm:max-w-3xl',
  media: 'sm:max-w-4xl',
  split: 'sm:max-w-5xl',
}

interface AuthoringDialogProps {
  title: string
  description: string
  closeLabel?: string
  size?: keyof typeof widths
  children: ReactNode
}

export function AuthoringDialog({ title, description, closeLabel, size = 'form', children }: AuthoringDialogProps) {
  const t = useT()
  const titleRef = useRef<HTMLHeadingElement>(null)
  return (
    <DialogContent
      data-exam-authoring=""
      initialFocus={titleRef}
      closeLabel={closeLabel ?? t('common.close')}
      className={cn('max-h-11/12 gap-0 p-0 sm:w-11/12', widths[size])}
    >
      <DialogHeader className="mx-4 shrink-0 border-b py-4 sm:mx-6 lg:mx-8 lg:py-6">
        <DialogTitle tabIndex={-1} ref={titleRef} className="break-words">{title}</DialogTitle>
        <DialogDescription className="mr-4">{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  )
}

export function AuthoringBody({ children, split = false }: { children: ReactNode; split?: boolean }) {
  return (
    <DialogBody
      className="mx-0 my-0 overscroll-contain px-4 py-5 sm:px-6 lg:px-8 lg:py-6"
      contentClassName={cn('min-w-0', split ? 'grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-8' : 'flex flex-col gap-4')}
    >
      {children}
    </DialogBody>
  )
}

export function AuthoringActions({ children, status }: { children: ReactNode; status?: ReactNode }) {
  return (
    <DialogFooter className="shrink-0 flex-col border-t px-4 py-4 sm:flex-col sm:px-6 lg:px-8 lg:py-5">
      {status}
      <ActionGroup className="justify-end gap-2 data-stacked:flex-col-reverse">{children}</ActionGroup>
    </DialogFooter>
  )
}
