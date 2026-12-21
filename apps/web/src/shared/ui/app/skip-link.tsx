import type { MouseEvent } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { useT } from '@/shared/hooks/use-t'

export const MAIN_CONTENT_ID = 'main-content'

function focusMain(event: MouseEvent<HTMLAnchorElement>) {
  const main = document.getElementById(MAIN_CONTENT_ID)
  if (main === null) return
  event.preventDefault()
  main.focus()
}

export function SkipLink() {
  const t = useT()
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      data-slot="skip-link"
      onClick={focusMain}
      className={cn(buttonVariants(), 'fixed top-3 left-3 z-50 transition-none not-focus:sr-only max-md:hidden')}
    >
      {t('nav.skipToContent')}
    </a>
  )
}
