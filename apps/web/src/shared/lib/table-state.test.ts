import { describe, expect, it, vi } from 'vitest'

import { parseTableState, readTablePage, tableOffset, tablePageCount, tableSearchValidator, tableStateToSearch, withTableChange, type TableSpec, type TableState } from './table-state'

const spec: TableSpec = {
  filters: [{ id: 'status', accepts: (value) => ['active', 'deactivated'].includes(value) }, { id: 'from' }],
  sortKeys: ['created', 'last_sign_in', 'email'],
  defaultSort: { key: 'created', dir: 'desc' },
}

const base: TableState = { search: '', filters: {}, sort: { key: 'created', dir: 'desc' }, page: 1, size: 20 }

describe('parseTableState', () => {
  it('gives the default state for an empty URL', () => {
    expect(parseTableState({}, spec)).toEqual(base)
  })

  it('reads search, filters, sort, page and size', () => {
    const state = parseTableState({ q: ' ann ', status: 'active', from: '2026-01-01', sort: 'last_sign_in.asc', page: '3', size: 50 }, spec)
    expect(state).toEqual({ search: 'ann', filters: { status: 'active', from: '2026-01-01' }, sort: { key: 'last_sign_in', dir: 'asc' }, page: 3, size: 50 })
  })

  it('takes a number the router already parsed (a search that is all digits, a page)', () => {
    expect(parseTableState({ q: 123, page: 2 }, spec)).toMatchObject({ search: '123', page: 2 })
  })

  it('falls back for values that are unknown, out of range or hand-edited', () => {
    const state = parseTableState({ status: 'banana', sort: 'password.asc', page: '0', size: '7' }, spec)
    expect(state).toEqual(base)
    expect(parseTableState({ sort: 'created.sideways', page: 'x' }, spec)).toEqual(base)
    expect(parseTableState({ sort: 'created' }, spec).sort).toEqual(spec.defaultSort)
  })

  it('ignores a filter that is not in the spec', () => {
    expect(parseTableState({ role: 'admin' }, spec).filters).toEqual({})
  })
})

describe('tableStateToSearch', () => {
  it('leaves out the default, so the plain list has a clean URL', () => {
    expect(tableStateToSearch(base, spec)).toEqual({})
  })

  it('writes only what differs and reads back to the same state', () => {
    const state: TableState = { search: 'ann', filters: { status: 'deactivated' }, sort: { key: 'email', dir: 'asc' }, page: 4, size: 100 }
    const search = tableStateToSearch(state, spec)
    expect(search).toEqual({ q: 'ann', status: 'deactivated', sort: 'email.asc', page: 4, size: 100 })
    expect(parseTableState(search, spec)).toEqual(state)
  })
})

describe('withTableChange', () => {
  it('goes back to the first page when the query changes', () => {
    const third = { ...base, page: 3 }
    expect(withTableChange(third, { search: 'x' }).page).toBe(1)
    expect(withTableChange(third, { sort: { key: 'email', dir: 'asc' } }).page).toBe(1)
    expect(withTableChange(third, { size: 50 }).page).toBe(1)
  })

  it('keeps the page the caller chose', () => {
    expect(withTableChange(base, { page: 5 }).page).toBe(5)
  })
})

describe('paging helpers', () => {
  it('counts pages (at least one) and the offset of a page', () => {
    expect(tablePageCount(0, 20)).toBe(1)
    expect(tablePageCount(20, 20)).toBe(1)
    expect(tablePageCount(21, 20)).toBe(2)
    expect(tablePageCount(1248, 20)).toBe(63)
    expect(tableOffset({ page: 3, size: 50 })).toBe(100)
  })
})

describe('readTablePage', () => {
  interface Rec {
    id: number
    total: number | string
  }
  const record = (id: number): Rec => ({ id, total: 45 })
  const id = (row: Rec) => row.id
  const total = (row: Rec) => row.total

  it('maps the rows and takes the total from the first one (a bigint arrives as a string)', async () => {
    const fetchRows = vi.fn().mockResolvedValue([{ id: 1, total: '45' }, record(2)])
    const page = await readTablePage(fetchRows, { page: 3, size: 20 }, id, total)
    expect(page).toEqual({ rows: [1, 2], total: 45 })
    expect(fetchRows).toHaveBeenCalledWith(40, 20)
  })

  it('is empty with a total of zero when the first page has nothing', async () => {
    const fetchRows = vi.fn().mockResolvedValue([])
    expect(await readTablePage(fetchRows, { page: 1, size: 20 }, id, total)).toEqual({ rows: [], total: 0 })
    expect(fetchRows).toHaveBeenCalledTimes(1)
  })

  it('learns the total from the first row when the page asked for is past the end', async () => {
    const fetchRows = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([record(1)])
    const page = await readTablePage(fetchRows, { page: 9, size: 20 }, id, total)
    expect(page).toEqual({ rows: [], total: 45 })
    expect(fetchRows).toHaveBeenLastCalledWith(0, 1)
  })

  it('says nothing is there when even the first row is missing', async () => {
    const fetchRows = vi.fn().mockResolvedValue([])
    expect(await readTablePage(fetchRows, { page: 4, size: 20 }, id, total)).toEqual({ rows: [], total: 0 })
  })
})

describe('tableSearchValidator', () => {
  const validate = tableSearchValidator(spec)

  it('keeps the valid params of a table and drops the rest, so a strict router keeps them in the address', () => {
    expect(validate({ q: 'ann', status: 'active', page: '3', next: '/somewhere', sort: 'email.desc' })).toEqual({ q: 'ann', status: 'active', page: 3, sort: 'email.desc' })
  })

  it('writes nothing for an empty or invalid query', () => {
    expect(validate({})).toEqual({})
    expect(validate({ status: 'banana', page: '0', sort: 'password.asc' })).toEqual({})
  })
})
