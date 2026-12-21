import * as decks from './curated-decks-admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'

const failure = new Error('offline')
function backend(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error })
  return { rpc, client: { rpc } as unknown as SupabaseClient }
}

const base = { firstLanguageId: 1, secondLanguageId: 2, sourceId: 's' }
const names = { firstName: 'Food', secondName: 'Món ăn' }
const card = { firstText: 'rice', secondText: 'cơm', firstNote: '', firstExample: '', firstTranscription: '', secondNote: '', secondExample: '', secondTranscription: '' }
const root = { ...names, parent: null, depth: 0, cards: [] }
const child = { ...root, parent: 0, depth: 1, cards: [card] }

it('normalizes counts, missing tags, root ancestry and legacy flat decks', async () => {
  const deck = { id: 'd', first_name: names.firstName, second_name: names.secondName, card_count: '2' }
  const nested = { ...deck, parent_id: 'p', tag_ids: ['t'] }
  expect(await decks.listCuratedDecks(backend([deck, nested]).client)).toMatchObject([
    { ...names, tagIds: [], parentId: null, cardCount: 2 }, { parentId: 'p', tagIds: ['t'] },
  ])
  expect(await decks.getCuratedDeck(backend().client, 'd')).toBeNull()
  expect(await decks.getCuratedDeck(backend({ deck, cards: [{ first_text: 'rice' }] }).client, 'd')).toMatchObject({
    rootId: 'd', parentId: null, tree: [{ ...names, cardCount: 1 }], cards: [{ firstText: 'rice' }],
  })
  expect(await decks.getCuratedDeck(backend({ deck: nested, cards: [], root_id: 'p', tree: [nested] }).client, 'd')).toMatchObject({
    rootId: 'p', parentId: 'p', tree: [{ cardCount: 2, parentId: 'p' }],
  })
})

it('binds children to saved ids and imports only nonempty card batches', async () => {
  const { rpc, client } = backend('1')
  rpc.mockResolvedValueOnce({ data: 'parent' }).mockResolvedValueOnce({ data: 'child' })
  expect(await decks.importCuratedTree(client, [root, child], base)).toBe('parent')
  expect(rpc).toHaveBeenNthCalledWith(2, 'fc_content_save_curated_deck', expect.objectContaining({ p_parent_id: 'parent' }))
  expect(rpc).toHaveBeenLastCalledWith('fc_content_import_curated_cards', {
    p_deck: 'child', p_cards: [expect.objectContaining({ first_text: 'rice', second_text: 'cơm' })],
  })
  await expect(decks.importCuratedTree(client, [], base)).rejects.toThrow('nothing to import')
})

it('rolls back only an existing root and retains the first failure even if cleanup fails', async () => {
  const { rpc, client } = backend(null, failure)
  await expect(decks.importCuratedTree(client, [root], base)).rejects.toBe(failure)
  expect(rpc).toHaveBeenCalledTimes(1)
  rpc.mockResolvedValueOnce({ data: 'r' }).mockResolvedValueOnce({ data: 'c' })
    .mockResolvedValueOnce({ error: failure }).mockResolvedValueOnce({ error: new Error('cleanup') })
  await expect(decks.importCuratedTree(client, [root, child], base)).rejects.toBe(failure)
  expect(rpc).toHaveBeenLastCalledWith('fc_content_delete_curated_deck', { p_id: 'r' })
})

it('updates fields without moving the deck and reports failed writes', async () => {
  const { client, rpc } = backend('d')
  const draft = { ...base, ...names, description: '', tagIds: [], parentId: 'p', id: 'd' }
  await decks.saveCuratedDeck(client, draft)
  expect(rpc).toHaveBeenCalledWith('fc_content_save_curated_deck', expect.objectContaining({ p_parent_id: null }))
  for (const run of [
    () => decks.moveCuratedDeck(client, 'd', 'p'),
    () => decks.saveCuratedCard(client, 'd', { ...card, id: null }),
    () => decks.deleteCuratedCard(client, 'd', 'c'),
    () => decks.setCuratedDeckStatus(client, 'd', 'review'),
    () => decks.deleteCuratedDeck(client, 'd'),
  ]) {
    await expect(run()).resolves.toBeUndefined()
    rpc.mockResolvedValueOnce({ error: failure })
    await expect(run()).rejects.toBe(failure)
  }
  rpc.mockResolvedValue({ error: failure })
  await expect(decks.listCuratedDecks(client)).rejects.toBe(failure)
  await expect(decks.getCuratedDeck(client, 'd')).rejects.toBe(failure)
})

it('requests only languages in name order', async () => {
  const row = { id: 1, name: 'English' }
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockResolvedValueOnce({ data: [row] }).mockResolvedValue({ error: failure }) }
  const client = { from: () => query } as unknown as SupabaseClient
  expect(await decks.listLanguages(client)).toEqual([row])
  expect(query.eq).toHaveBeenCalledWith('kind', 'language')
  expect(query.order).toHaveBeenCalledWith('name')
  await expect(decks.listLanguages(client)).rejects.toBe(failure)
})
