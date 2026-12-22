import type { ReactNode } from 'react'

import { DEFAULT_EBOOK_I18N } from '../../core/host/runtime-host.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../core/kit/contract.ts'
import { DefaultCueTable } from '../../core/primitives/book-cue-table.tsx'

type CueTableProps = Parameters<NonNullable<EbookOptionalCapabilities['CueTable']>>[0]

export function KgiuCueTable(props: CueTableProps): ReactNode {
  const host = useHost()
  const fallbackLabel = host.t('ebook.table.label') || DEFAULT_EBOOK_I18N['ebook.table.label']
  const rows =
    props.appearance === 'contents'
      ? props.rows.map((row) =>
          row.length > 0
            ? [<span key="toc-num" className="kgiu-toc-num">{row[0]}</span>, ...row.slice(1)]
            : row,
        )
      : props.rows
  return (
    <div data-kgiu-table={props.appearance ?? 'default'} className="kgiu-table-shell">
      <DefaultCueTable {...props} rows={rows} fallbackLabel={fallbackLabel} />
    </div>
  )
}
