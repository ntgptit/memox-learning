import { describe, expect, it } from 'vitest'

import { parseTableState } from '@/shared/lib/table-state'

import { MEDIA_TABLE } from './media-table'

describe('the media table', () => {
  it('starts newest first and takes kind, state, module, usage, and entity filters', () => {
    expect(parseTableState({}, MEDIA_TABLE).sort).toEqual({ key: 'created', dir: 'desc' })
    expect(
      parseTableState(
        {
          kind: 'audio',
          state: 'published',
          module: 'stories',
          usage: 'in_use',
          entity: 'story:11111111-1111-4111-8111-111111111111',
          sort: 'size.asc',
        },
        MEDIA_TABLE,
      ),
    ).toMatchObject({
      filters: {
        kind: 'audio',
        state: 'published',
        module: 'stories',
        usage: 'in_use',
        entity: 'story:11111111-1111-4111-8111-111111111111',
      },
      sort: { key: 'size', dir: 'asc' },
    })
    expect(parseTableState({ kind: 'gif', state: 'old', module: 'other', usage: 'bad', entity: 'bad', sort: 'path.asc' }, MEDIA_TABLE)).toMatchObject({
      filters: {},
      sort: { key: 'created', dir: 'desc' },
    })
  })
})
