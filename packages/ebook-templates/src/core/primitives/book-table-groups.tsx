import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../explanation/lang-attrs.ts'
import { renderInlineEmphasis } from './book-inline-text.tsx'

export interface BookTableColumnGroup {
  label: string
  /** Language of `label` when it explains the lesson. */
  explanationLang?: string
  translated?: string
  span: number
}

/** Columns that sit under a group without a label. */
export function columnsUnderBlankGroups(groups: readonly BookTableColumnGroup[] | undefined): ReadonlySet<number> {
  const cols = new Set<number>()
  let start = 0
  for (const group of groups ?? []) {
    if (group.label.length === 0) for (let col = start; col < start + group.span; col += 1) cols.add(col)
    start += group.span
  }
  return cols
}

export function BookTableColumnGroupRow({
  groups,
  translationLang,
  rowClassName,
  cellClassName,
  renderBlank,
  holdsFirstColumn = false,
}: {
  groups: readonly BookTableColumnGroup[] | undefined
  translationLang?: string
  rowClassName: string
  cellClassName: string
  /** Draws the cells of a group without a label; an empty cell when absent. */
  renderBlank?: (startCol: number, span: number) => ReactNode
  holdsFirstColumn?: boolean
}): ReactNode {
  if (groups === undefined || groups.length === 0) return null
  const starts = groups.map((_, idx) => groups.slice(0, idx).reduce((sum, prev) => sum + prev.span, 0))
  return (
    <tr data-table-column-groups="" className={rowClassName}>
      {groups.map((group, idx) =>
        group.label.length === 0 && renderBlank ? (
          renderBlank(starts[idx]!, group.span)
        ) : group.label.length === 0 ? (
          <td key={`blank-${String(idx)}`} colSpan={group.span} data-sticky-col={holdsFirstColumn && idx === 0 && group.span === 1 ? 'true' : undefined} className={cellClassName} />
        ) : (
          <th key={`${group.label}-${String(idx)}`} scope="colgroup" colSpan={group.span} data-sticky-col={holdsFirstColumn && idx === 0 && group.span === 1 ? 'true' : undefined} className={`${cellClassName} text-center`}>
            <span className="flex flex-col items-center gap-0.5">
              <span {...explanationLangAttrs(group.explanationLang)}>{renderInlineEmphasis(group.label)}</span>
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
    <span data-cell-floor="" className="flex min-w-16 flex-col gap-0.5">
      <span>{children}</span>
      <span lang={translationLang} className="eb-muted-ink text-pretty text-xs font-normal">
        {renderInlineEmphasis(translated)}
      </span>
    </span>
  )
}

/** Widths of the columns as printed; without weights the browser shares the width as before. */
export function BookTableColumnWidths({ weights }: { weights?: readonly number[] }): ReactNode {
  if (weights === undefined) return null
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return (
    <colgroup>
      {weights.map((weight, idx) => (
        <col key={idx} style={{ width: `${String(Math.round((weight / total) * 10000) / 100)}%` }} />
      ))}
    </colgroup>
  )
}
