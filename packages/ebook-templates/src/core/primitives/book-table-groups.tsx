import type { ReactNode } from 'react'

import { renderInlineEmphasis } from './book-inline-text.tsx'

export interface BookTableColumnGroup {
  label: string
  translated?: string
  span: number
}

export function BookTableColumnGroupRow({
  groups,
  translationLang,
  rowClassName,
  cellClassName,
}: {
  groups: readonly BookTableColumnGroup[] | undefined
  translationLang?: string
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
            <span className="flex flex-col items-center gap-0.5">
              <span>{renderInlineEmphasis(group.label)}</span>
              {group.translated ? (
                <span lang={translationLang} className="eb-muted-ink text-xs font-normal">
                  {renderInlineEmphasis(group.translated)}
                </span>
              ) : null}
            </span>
          </th>
        ),
      )}
    </tr>
  )
}

export function BookTableGroupLabel({
  children,
  translated,
  translationLang,
}: {
  children: ReactNode
  translated?: string
  translationLang?: string
}): ReactNode {
  if (!translated) return children
  return (
    <span className="flex flex-col gap-0.5">
      <span>{children}</span>
      <span lang={translationLang} className="eb-muted-ink text-pretty text-xs font-normal">
        {renderInlineEmphasis(translated)}
      </span>
    </span>
  )
}
