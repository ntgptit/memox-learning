import type { ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

export interface BookTableColumnGroup {
  label: string
  span: number
}

export function BookTableColumnGroupRow({
  groups,
  rowClassName,
  cellClassName,
}: {
  groups: readonly BookTableColumnGroup[] | undefined
  rowClassName: string
  cellClassName: string
}): ReactNode {
  if (groups === undefined || groups.length === 0) return null
  return (
    <tr data-table-column-groups="" className={rowClassName}>
      {groups.map((group, idx) =>
        group.label.length === 0 ? (
          <td key={`blank-${String(idx)}`} colSpan={group.span} className={cellClassName} />
        ) : (
          <th key={`${group.label}-${String(idx)}`} scope="colgroup" colSpan={group.span} className={`${cellClassName} text-center`}>
            {renderInlineEmphasis(group.label)}
          </th>
        ),
      )}
    </tr>
  )
}

export function BookTableGroupLabel({ children, translated }: { children: ReactNode; translated?: string }): ReactNode {
  if (!translated) return children
  return (
    <span data-cell-floor="" className="flex min-w-16 flex-col gap-0.5">
      <span>{children}</span>
      <span className="eb-muted-ink text-pretty text-xs font-normal">{renderInlineEmphasis(translated)}</span>
    </span>
  )
}
