import { XIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { FocusPageShell, StickyBar } from '@/shared/ui'

import { SESSION_STICKY_BAR } from './session-blocks'

export interface SessionFrameProps {
  title: string
  exitLabel: string
  onExit: () => void
  counter?: string | undefined
  progress: number | null
  progressLabel?: string | undefined
  end?: ReactNode
  children: ReactNode
}

export function SessionFrame({ title, exitLabel, onExit, counter, progress, progressLabel, end, children }: SessionFrameProps) {
  return (
    <FocusPageShell
      slot="session-frame"
      width="standard"
      mainPart="focusmain"
      mainClassName="items-center gap-4 md:gap-5 md:pt-6 md:pb-8"
      topBar={
        <StickyBar data-part="fbar" className={SESSION_STICKY_BAR}>
          <div data-part="fbar/fwrap" className="mx-auto flex min-h-13 w-full max-w-312 items-center gap-3 px-2 py-1 md:min-h-15 md:px-4 md:py-0">
            <Button data-part="fbar/fwrap/icb" variant="quiet" size="icon" aria-label={exitLabel} onClick={onExit}>
              <XIcon aria-hidden="true" />
            </Button>
            <h1 data-part="fbar/fwrap/fmid/ft2" className="line-clamp-2 min-w-0 flex-1 wrap-anywhere text-muted-foreground type-item md:truncate">{title}</h1>
            {counter === undefined ? null : <span data-part="fbar/fwrap/fr/meta" className="hidden text-muted-foreground type-meta tabular-nums md:inline">{counter}</span>}
            {end}
          </div>
          {progress === null ? null : <Progress data-part="fbar/fprog" value={progress} size="sm" aria-label={progressLabel} className="-mb-px gap-0" />}
        </StickyBar>
      }
    >
      {children}
    </FocusPageShell>
  )
}
