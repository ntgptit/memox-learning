import type { CSSProperties, ReactNode } from 'react'

import { useKit } from '../../core/kit/context.tsx'
import type { QuestionItemGroupEntry, QuestionItemGroupsProps } from '../../core/strategies/contracts.ts'

const FRAMELESS_ALT = (group: QuestionItemGroupEntry): string => group.alt ?? `#${String(group.index + 1)}`

function groupWidthStyle(group: QuestionItemGroupEntry): CSSProperties | undefined {
  return group.mediaWidthPercent === undefined
    ? undefined
    : ({ '--kgiu-group-media': `${String(group.mediaWidthPercent)}%` } as CSSProperties)
}

function PictureLeftGroup({ group }: { group: QuestionItemGroupEntry }): ReactNode {
  return (
    <div
      data-item-group={group.groupId}
      data-picture-left="true"
      data-group-media-width={group.mediaWidthPercent}
      style={groupWidthStyle(group)}
      role="group"
      aria-label={FRAMELESS_ALT(group)}
      className="flex flex-col gap-3"
    >
      {group.materials}
      <div data-group-row="" className="flex flex-col gap-3 sm:grid sm:grid-cols-[minmax(11rem,28%)_minmax(0,1fr)] sm:items-start sm:gap-5">
        {group.renderStimulus({ framed: false })}
        <div className="flex min-w-0 flex-col gap-2.5">{group.items}</div>
      </div>
    </div>
  )
}

function StackedGroup({ blockId, group }: { blockId: string; group: QuestionItemGroupEntry }): ReactNode {
  const { coreKit } = useKit()
  const numberId = `${blockId}-group-${String(group.index + 1)}`
  const hidden = group.numberHidden === true
  const stimulus = group.renderStimulus({ framed: group.mediaPlacement === undefined })
  return (
    <div
      data-item-group={group.groupId}
      data-group-media={group.mediaPlacement}
      data-group-media-width={group.mediaWidthPercent}
      style={groupWidthStyle(group)}
      role="group"
      aria-labelledby={hidden ? undefined : numberId}
      aria-label={hidden ? FRAMELESS_ALT(group) : undefined}
      className="flex flex-col gap-3"
    >
      {group.materials}
      {hidden ? (
        stimulus
      ) : (
        <div className="flex items-start gap-2">
          <span id={numberId} data-item-group-number="" className="shrink-0">
            <coreKit.ItemNumber value={group.index + 1} />
          </span>
          <div className="min-w-0 flex-1">{stimulus}</div>
        </div>
      )}
      <div className={hidden ? 'flex flex-col gap-3' : 'flex flex-col gap-3 sm:pl-9'}>{group.items}</div>
    </div>
  )
}

export function KgiuItemGroups({ blockId, appearance, mediaSize, groups }: QuestionItemGroupsProps): ReactNode {
  const isPictureLeft = appearance === 'picture-left'
  return (
    <div data-groups-appearance={appearance} data-media-size={mediaSize} className="flex flex-col gap-6">
      {groups.map((group) =>
        (group.mediaPlacement ?? (isPictureLeft ? 'left' : 'above')) === 'left' ? (
          <PictureLeftGroup key={group.groupId} group={group} />
        ) : (
          <StackedGroup key={group.groupId} blockId={blockId} group={group} />
        ),
      )}
    </div>
  )
}
