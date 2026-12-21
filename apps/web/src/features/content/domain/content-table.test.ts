import { describe, expect, it } from 'vitest'

import { parseTableState } from '@/shared/lib/table-state'

import { SOURCES_TABLE, TAGS_TABLE } from './content-table'

describe('the content tables', () => {
  it('starts the tags by kind and takes a kind and a state', () => {
    expect(parseTableState({}, TAGS_TABLE).sort).toEqual({ key: 'kind', dir: 'asc' })
    expect(parseTableState({ kind: 'skill', state: 'archived' }, TAGS_TABLE).filters).toEqual({ kind: 'skill', state: 'archived' })
    expect(parseTableState({ kind: 'colour', state: 'all' }, TAGS_TABLE).filters).toEqual({})
  })

  it('starts the sources by name and takes a licence and a state', () => {
    expect(parseTableState({}, SOURCES_TABLE).sort).toEqual({ key: 'name', dir: 'asc' })
    expect(parseTableState({ license: 'licensed', sort: 'author.desc' }, SOURCES_TABLE)).toMatchObject({ filters: { license: 'licensed' }, sort: { key: 'author', dir: 'desc' } })
    expect(parseTableState({ license: 'free', sort: 'url.asc' }, SOURCES_TABLE)).toMatchObject({ filters: {}, sort: { key: 'name', dir: 'asc' } })
  })
})
