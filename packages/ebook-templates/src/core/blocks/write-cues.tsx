import type { ReactNode } from 'react'

import { useEbookRenderContext, useHost } from '../kit/context.tsx'
import { renderInlineEmphasis } from '../primitives/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'

export function WriteReplayButton({ targetBlockId }: { targetBlockId: string | undefined }): ReactNode {
  const host = useHost()
  const { replayCues } = useEbookRenderContext()
  const cue = targetBlockId === undefined ? undefined : replayCues?.get(targetBlockId)
  if (targetBlockId === undefined || cue === undefined) return null
  return (
    <span data-replay-of={targetBlockId} className="inline-flex">
      <AudioTrigger cue={{ ...cue, label: host.t('ebook.write.replay') }} />
    </span>
  )
}

export function WriteCueChips({ id, chips }: { id: string; chips: readonly string[] | undefined }): ReactNode {
  const host = useHost()
  if (chips === undefined || chips.length === 0) return null
  const labelId = `${id}-cue-chips`
  return (
    <div data-cue-chips="" role="group" aria-labelledby={labelId} className="flex basis-full flex-wrap items-center gap-1.5">
      <span id={labelId} className="eb-accent-ink text-xs font-bold">
        {host.t('ebook.write.cueChips')}
      </span>
      {chips.map((chip, chipIdx) => (
        <span key={`${chipIdx}-${chip}`} data-cue-chip="" className="eb-chip-surface rounded-md border px-2.5 py-1 text-sm font-medium">
          {renderInlineEmphasis(chip)}
        </span>
      ))}
    </div>
  )
}
