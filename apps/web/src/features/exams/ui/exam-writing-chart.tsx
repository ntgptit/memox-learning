import { BarChart3Icon } from 'lucide-react'

import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useT } from '@/shared/hooks/use-t'
import { SectionSurface } from '@/shared/ui'

export interface ExamWritingChartProps {
  data: unknown
}

interface BarRow {
  label: string
  value: number
  display: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(formatCell).join(', ')
  if (isRecord(value)) {
    return Object.entries(value)
      .map(([k, v]) => `${k}: ${formatCell(v)}`)
      .join(' · ')
  }
  return String(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

const META_KEYS = new Set(['title', 'unit', 'source'])

function extractNumericRows(data: unknown, unit: string): BarRow[] | null {
  if (!isRecord(data)) return null
  if ('labels' in data || 'values' in data) {
    const hasOnlyChartKeys = Object.keys(data).every((key) => key === 'labels' || key === 'values' || META_KEYS.has(key))
    if (
      hasOnlyChartKeys &&
      Array.isArray(data.labels) &&
      Array.isArray(data.values) &&
      data.labels.length > 0 &&
      data.labels.length === data.values.length &&
      data.values.every(isFiniteNumber)
    ) {
      return data.labels.map((label, idx) => {
        const num = (data.values as number[])[idx]!
        return { label: String(label), value: num, display: unit ? `${num}${unit}` : String(num) }
      })
    }
    return null
  }
  const entries = Object.entries(data).filter(([key]) => !META_KEYS.has(key))
  if (entries.length > 0 && entries.every(([, v]) => isFiniteNumber(v))) {
    return entries.map(([label, v]) => ({
      label,
      value: v as number,
      display: unit ? `${v as number}${unit}` : String(v),
    }))
  }
  return null
}

function extractTableRows(data: unknown): { columns: string[]; rows: Record<string, unknown>[] } | null {
  if (Array.isArray(data) && data.length > 0 && data.every(isRecord)) {
    const columns = [...new Set(data.flatMap((row) => Object.keys(row)))]
    return columns.length > 0 ? { columns, rows: data } : null
  }
  if (isRecord(data) && Array.isArray(data.rows) && data.rows.length > 0 && data.rows.every(isRecord)) {
    const columns = [...new Set(data.rows.flatMap((row) => Object.keys(row)))]
    return columns.length > 0 ? { columns, rows: data.rows } : null
  }
  return null
}

export function ExamWritingChart({ data }: ExamWritingChartProps) {
  const t = useT()
  if (data === null || data === undefined) return null

  const title = isRecord(data) && typeof data.title === 'string' && data.title.trim() !== '' ? data.title.trim() : null
  const unit = isRecord(data) && typeof data.unit === 'string' ? data.unit.trim() : ''
  const numericRows = extractNumericRows(data, unit)
  const tableData = numericRows === null ? extractTableRows(data) : null
  const maxVal = numericRows === null ? 0 : Math.max(1, ...numericRows.map((row) => Math.abs(row.value)))

  return (
    <SectionSurface
      surface="outlined"
      role="region"
      aria-label={title ?? t('exam.writing.chartTitle')}
      className="@container flex min-w-0 flex-col gap-3 overflow-x-auto scrollbar-none bg-surface-tint p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3Icon aria-hidden="true" className="size-4 shrink-0 text-link" />
          <span className="type-label text-foreground">{title ?? t('exam.writing.chartTitle')}</span>
        </div>
        {unit !== '' ? <span className="type-meta text-muted-foreground">{unit}</span> : null}
      </div>

      {numericRows !== null ? (
        <Table>
          <TableBody>
            {numericRows.map((row, idx) => {
              const widthPct = Math.max(4, Math.min(100, Math.round((Math.abs(row.value) / maxVal) * 100)))
              return (
                <TableRow key={`${row.label}-${idx}`}>
                  <TableCell className="whitespace-nowrap">
                    <span className="type-label text-foreground">{row.label}</span>
                  </TableCell>
                  <TableCell className="w-full">
                    <Progress value={widthPct} size="sm" aria-label={row.label} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    <span className="type-label text-foreground">{row.display}</span>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : tableData !== null ? (
        <Table>
          <TableHeader>
            <TableRow>
              {tableData.columns.map((col) => (
                <TableHead key={col}>{col}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableData.rows.map((row, idx) => (
              <TableRow key={idx}>
                {tableData.columns.map((col) => (
                  <TableCell key={col} className="tabular-nums">
                    {formatCell(row[col])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : isRecord(data) ? (
        <Table>
          <TableBody>
            {Object.entries(data)
              .filter(([key]) => key !== 'title' && key !== 'unit')
              .map(([key, value]) => (
                <TableRow key={key}>
                  <TableCell className="whitespace-nowrap">
                    <span className="type-meta text-muted-foreground">{key}</span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <span className="type-label text-foreground">{formatCell(value)}</span>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      ) : (
        <p className="type-body text-foreground">{formatCell(data)}</p>
      )}
    </SectionSurface>
  )
}
