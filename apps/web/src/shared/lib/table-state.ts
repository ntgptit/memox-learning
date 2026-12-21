export type SortDirection = 'asc' | 'desc'

export interface TableSort {
  key: string
  dir: SortDirection
}

export interface TableState {
  search: string
  filters: Readonly<Record<string, string>>
  sort: TableSort
  page: number
  size: number
}

export const TABLE_PAGE_SIZES = [20, 50, 100] as const
export const DEFAULT_PAGE_SIZE = 20

export interface TableSpec {
  filters: readonly { id: string; accepts?: (value: string) => boolean }[]
  sortKeys: readonly string[]
  defaultSort: TableSort
}

type RawSearch = Readonly<Record<string, unknown>>

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function parseSort(raw: unknown, spec: TableSpec): TableSort {
  const value = text(raw)
  const cut = value.lastIndexOf('.')
  if (cut < 0) return spec.defaultSort
  const key = value.slice(0, cut)
  const dir = value.slice(cut + 1)
  if ((dir !== 'asc' && dir !== 'desc') || !spec.sortKeys.includes(key)) return spec.defaultSort
  return { key, dir }
}

function positiveInt(raw: unknown): number | null {
  const value = Number(text(raw))
  return Number.isInteger(value) && value >= 1 ? value : null
}

export function parseTableState(raw: RawSearch, spec: TableSpec): TableState {
  const filters: Record<string, string> = {}
  for (const filter of spec.filters) {
    const value = text(raw[filter.id])
    if (value !== '' && (filter.accepts === undefined || filter.accepts(value))) filters[filter.id] = value
  }
  const size = positiveInt(raw.size)
  return {
    search: text(raw.q).trim(),
    filters,
    sort: parseSort(raw.sort, spec),
    page: positiveInt(raw.page) ?? 1,
    size: size !== null && (TABLE_PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
  }
}

export function tableStateToSearch(state: TableState, spec: TableSpec): Record<string, string | number | undefined> {
  const search: Record<string, string | number | undefined> = {}
  if (state.search !== '') search.q = state.search
  for (const [id, value] of Object.entries(state.filters)) search[id] = value
  if (state.sort.key !== spec.defaultSort.key || state.sort.dir !== spec.defaultSort.dir) search.sort = `${state.sort.key}.${state.sort.dir}`
  if (state.page > 1) search.page = state.page
  if (state.size !== DEFAULT_PAGE_SIZE) search.size = state.size
  return search
}

export function tableSearchValidator(spec: TableSpec): (raw: Record<string, unknown>) => Record<string, string | number | undefined> {
  return (raw) => tableStateToSearch(parseTableState(raw, spec), spec)
}

export function withTableChange(state: TableState, change: Partial<TableState>): TableState {
  const next = { ...state, ...change }
  const pageChosen = change.page !== undefined
  return pageChosen ? next : { ...next, page: 1 }
}

export function tablePageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size))
}

export function tableOffset(state: Pick<TableState, 'page' | 'size'>): number {
  return (state.page - 1) * state.size
}

export interface TablePage<T> {
  rows: readonly T[]
  total: number
}

export async function readTablePage<R, T>(fetchRows: (offset: number, limit: number) => Promise<R[]>, state: Pick<TableState, 'page' | 'size'>, map: (record: R) => T, totalOf: (record: R) => number | string): Promise<TablePage<T>> {
  const records = await fetchRows(tableOffset(state), state.size)
  const [first] = records
  if (first !== undefined) return { rows: records.map(map), total: Number(totalOf(first)) }
  if (state.page === 1) return { rows: [], total: 0 }
  const [any] = await fetchRows(0, 1)
  return { rows: [], total: any === undefined ? 0 : Number(totalOf(any)) }
}
