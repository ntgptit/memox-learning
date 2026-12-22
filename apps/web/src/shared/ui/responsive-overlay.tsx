import { createContext, use, type ComponentProps } from 'react'

import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { cn } from '@/shared/lib/utils'

const ResponsiveOverlayMobileContext = createContext(false)

type CloseButtonProps =
  | { closeLabel: string; showCloseButton?: true }
  | { showCloseButton: false; closeLabel?: string }

export function ResponsiveOverlay({ children, ...props }: ComponentProps<typeof Dialog>) {
  const isMobile = useIsMobile()
  const Root = isMobile ? Sheet : Dialog
  return (
    <ResponsiveOverlayMobileContext value={isMobile}>
      <Root {...props}>{children}</Root>
    </ResponsiveOverlayMobileContext>
  )
}

export function ResponsiveOverlayTrigger(props: ComponentProps<typeof DialogTrigger>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetTrigger {...props} /> : <DialogTrigger {...props} />
}

export function ResponsiveOverlayContent({
  showCloseButton = true,
  closeLabel,
  ...props
}: Omit<ComponentProps<typeof DialogContent>, 'showCloseButton' | 'closeLabel'> & CloseButtonProps) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  if (isMobile) {
    return (
      <SheetContent
        data-responsive-overlay="sheet"
        side="bottom"
        showCloseButton={showCloseButton}
        closeLabel={closeLabel}
        {...props}
      />
    )
  }
  return (
    <DialogContent
      data-responsive-overlay="dialog"
      showCloseButton={showCloseButton}
      closeLabel={closeLabel}
      {...props}
    />
  )
}

export function ResponsiveOverlayHeader(props: ComponentProps<'div'>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetHeader {...props} /> : <DialogHeader {...props} />
}

export function ResponsiveOverlayTitle(props: ComponentProps<typeof DialogTitle>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetTitle {...props} /> : <DialogTitle {...props} />
}

export function ResponsiveOverlayDescription(props: ComponentProps<typeof DialogDescription>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetDescription {...props} /> : <DialogDescription {...props} />
}

export function ResponsiveOverlayBody({
  className,
  contentClassName,
  ...props
}: ComponentProps<typeof DialogBody>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  if (isMobile) {
    return <SheetBody className={cn(contentClassName, className)} {...props} />
  }
  return <DialogBody className={className} contentClassName={contentClassName} {...props} />
}

export function ResponsiveOverlayFooter(props: ComponentProps<'div'>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetFooter {...props} /> : <DialogFooter {...props} />
}

export function ResponsiveOverlayClose(props: ComponentProps<typeof DialogClose>) {
  const isMobile = use(ResponsiveOverlayMobileContext)
  return isMobile ? <SheetClose {...props} /> : <DialogClose {...props} />
}
