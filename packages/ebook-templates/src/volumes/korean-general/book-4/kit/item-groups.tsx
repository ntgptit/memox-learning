import type { ReactNode } from 'react'

import { useKit } from '../../../../core/kit/context.tsx'
import type { QuestionItemGroupsProps } from '../../../../core/strategies/contracts.ts'

/** "(1) \u2460 ...": the number of the talk stands before its first sentence. The name of the talk is only read aloud. */
export function ItemGroups({ blockId, groups }: QuestionItemGroupsProps): ReactNode {
  const { coreKit } = useKit()
  return (
    <div className="b4-groups">
      {groups.map((group) => {
        const nameId = `${blockId}-group-${String(group.index + 1)}`
        return (
          <div key={group.groupId} data-item-group={group.groupId} role="group" aria-labelledby={nameId} className="b4-group">
            <span id={nameId} data-item-group-number="" className="b4-item-lead">
              {group.numberHidden ? null : <coreKit.ItemNumber value={group.index + 1} />}
              <span className="sr-only">{group.renderStimulus()}</span>
            </span>
            <div className="b4-group-body">
              {group.materials}
              <div className="b4-group-items">{group.items}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
