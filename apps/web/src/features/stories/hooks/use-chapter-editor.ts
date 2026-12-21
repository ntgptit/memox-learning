import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { publishMedia, type MediaRef } from '@/features/media'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useT } from '@/shared/hooks/use-t'

import { setDeckMatchDisabled } from '../data/story-deck-rpc'
import { getEditorChapter, saveChapterContent, setChapterStatus, type EditorChapterContent } from '../data/story-editor-rpc'
import type { BlockKind } from '../domain/story-blocks'
import { blockProblems, languageProblems, type BlockProblem, type StoryStatus } from '../domain/story-editing'
import { changeKind, fromEditorBlocks, imageAssetIds, moveBlock, newBlock, toEditorBlocks, withMarkup, type EditorBlock, type TextEditorBlock } from '../domain/story-editor-blocks'
import type { DeckMatch, EditorTerm } from '../domain/story-glossary'
import { useStoryRun } from './use-story-run'

export function useEditorChapter(chapterId: string) {
  const read = useCallback((client: SupabaseClient) => getEditorChapter(client, chapterId), [chapterId])
  return useServerRead(read, 'the chapter')
}

export function useChapterBlocks(content: EditorChapterContent, onSaved: () => void) {
  const t = useT()
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => toEditorBlocks(content.blocks, content.termsOf, content.translationsOf))
  const [languageId, setLanguageId] = useState<number | null>(content.translationLanguages[0]?.id ?? null)
  const [media, setMedia] = useState<Record<string, MediaRef>>({})
  const [dirty, setDirty] = useState(false)
  const { busy, run } = useStoryRun(onSaved)
  const problems: BlockProblem[] = [...blockProblems(fromEditorBlocks(blocks, null)), ...languageProblems(blocks)]
  const savedMarkup = useMemo(() => {
    const markup: Record<string, string> = {}
    for (const block of toEditorBlocks(content.blocks)) {
      if (block.kind !== 'image' && block.kind !== 'divider') markup[block.id] = block.markup
    }
    return markup
  }, [content.blocks])

  const change = (next: EditorBlock[]) => {
    setBlocks(next)
    setDirty(true)
  }
  const indexOf = (id: string) => blocks.findIndex((block) => block.id === id)

  const send = (client: SupabaseClient, list: readonly EditorBlock[]) => saveChapterContent(client, content.chapter.id, list)
  const changeTerms = (blockId: string, next: (terms: EditorTerm[]) => EditorTerm[]) =>
    change(blocks.map((block) => (block.id === blockId && block.kind !== 'image' && block.kind !== 'divider' ? { ...block, terms: next(block.terms) } : block)))

  const deckMatches = (blockId: string): { matches: DeckMatch[]; isStale: boolean } => {
    const block = blocks.find((item) => item.id === blockId)
    const current = block === undefined || block.kind === 'image' || block.kind === 'divider' ? null : block.markup
    return { matches: content.deckMatchesOf[blockId] ?? [], isStale: current !== savedMarkup[blockId] }
  }

  return {
    blocks,
    dirty,
    languageId,
    setLanguageId,
    replaceBlocks: change,
    deckMatches,
    freshMatches: (blockId: string): DeckMatch[] => {
      const { matches, isStale } = deckMatches(blockId)
      return isStale ? [] : matches
    },
    toggleMatch: (termId: string, isDisabled: boolean) =>
      void run((client) => setDeckMatchDisabled(client, termId, isDisabled), t(isDisabled ? 'admin.stories.match.offDone' : 'admin.stories.match.onDone')),
    busy,
    problems,
    mediaOf: (block: Extract<EditorBlock, { kind: 'image' }>): MediaRef | null => {
      if (block.assetId === null) return null
      return media[block.assetId] ?? { id: block.assetId, name: t('admin.stories.block.imageCurrent'), kind: 'image', status: 'draft' }
    },
    add: (kind: BlockKind, afterId: string | null) => {
      const next = [...blocks]
      const at = afterId === null ? next.length : indexOf(afterId) + 1
      next.splice(at, 0, newBlock(kind, crypto.randomUUID()))
      change(next)
    },
    update: (block: EditorBlock) =>
      change(
        blocks.map((current) => {
          if (current.id !== block.id) return current
          if (block.kind === 'image' || block.kind === 'divider' || current.kind === 'image' || current.kind === 'divider') return block
          if (current.markup === block.markup) return block
          return { ...block, terms: withMarkup(current as TextEditorBlock, block.markup).terms }
        }),
      ),
    termContext: (blockId: string) => {
      const block = blocks.find((item) => item.id === blockId)
      return block === undefined || block.kind === 'image' || block.kind === 'divider' ? null : block
    },
    putTerm: (blockId: string, term: EditorTerm) =>
      changeTerms(blockId, (terms) => [...terms.filter((item) => item.id !== term.id), term].sort((a, b) => a.start - b.start)),
    confirmTerm: (blockId: string, termId: string) => changeTerms(blockId, (terms) => terms.map((item) => (item.id === termId ? { ...item, needsReview: false } : item))),
    removeTerm: (blockId: string, termId: string) => changeTerms(blockId, (terms) => terms.filter((item) => item.id !== termId)),
    setImage: (blockId: string, ref: MediaRef | null) => {
      if (ref !== null) setMedia({ ...media, [ref.id]: ref })
      change(blocks.map((block) => (block.id === blockId && block.kind === 'image' ? { ...block, assetId: ref === null ? null : ref.id } : block)))
    },
    retype: (blockId: string, kind: BlockKind) => change(blocks.map((block) => (block.id === blockId ? changeKind(block, kind) : block))),
    move: (blockId: string, delta: number) => change(moveBlock(blocks, indexOf(blockId), delta)),
    remove: (blockId: string) => change(blocks.filter((block) => block.id !== blockId)),
    save: (next?: EditorBlock[]) => {
      if (next !== undefined) setBlocks(next)
      return run((client) => send(client, next ?? blocks), t('admin.stories.chapter.contentSaved'), () => setDirty(false))
    },
    setStatus: (status: StoryStatus) =>
      run(
        async (client) => {
          if (dirty) await send(client, blocks)
          if (status === 'published') {
            for (const id of imageAssetIds(blocks)) await publishMedia(client, id)
          }
          await setChapterStatus(client, content.chapter.id, status)
        },
        t(`admin.stories.chapter.statusDone.${status}`),
        () => setDirty(false),
      ),
  }
}
