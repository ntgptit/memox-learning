import type { SupabaseClient } from '@supabase/supabase-js'

import { publishMedia } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { setStoryDecks } from '../data/story-deck-rpc'
import { deleteChapter, deleteStory, getEditorChapter, moveChapter, publishDraftChapters, saveChapter, saveStory, setChapterStatus, setStoryIllustration, setStoryStatus, type EditorChapter, type StoryDraft } from '../data/story-editor-rpc'
import type { StoryStatus } from '../domain/story-editing'

type Run = (action: (client: SupabaseClient) => Promise<unknown>, done: string | (() => string), after?: () => void) => Promise<boolean>

async function publishImages(client: SupabaseClient, ids: readonly string[]): Promise<void> {
  for (const id of ids) await publishMedia(client, id)
}

async function chapterImageIds(client: SupabaseClient, chapterId: string): Promise<string[]> {
  const content = await getEditorChapter(client, chapterId)
  const ids: string[] = []
  for (const block of content.blocks) {
    if (block.kind === 'image' && !ids.includes(block.assetId)) ids.push(block.assetId)
  }
  return ids
}

export function useStoryCommands(storyId: string, run: Run) {
  const t = useT()
  const toast = useToast()
  return {
    saveInfo: (draft: StoryDraft, status: StoryStatus, picture: { key: number | null; stored: number | null }) =>
      run(async (client) => {
        if (status === 'published' && draft.coverAssetId !== null) await publishImages(client, [draft.coverAssetId])
        await saveStory(client, draft)
        if (picture.key !== picture.stored) await setStoryIllustration(client, storyId, picture.key)
      }, t('admin.stories.saved')),
    setStatus: (status: StoryStatus, coverAssetId: string | null, withChapters = false) => {
      const chapters = { published: 0, skipped: 0 }
      return run(
        async (client) => {
          if (status === 'published' && coverAssetId !== null) await publishImages(client, [coverAssetId])
          await setStoryStatus(client, storyId, status)
          if (withChapters) Object.assign(chapters, await publishDraftChapters(client, storyId))
        },
        () => (withChapters ? t('admin.stories.publishWithChapters.done', { count: chapters.published }) : t(`admin.stories.statusDone.${status}`)),
        () => {
          if (chapters.skipped > 0) toast.add({ title: t('admin.stories.publishChapters.skipped', { count: chapters.skipped }), type: 'info' })
        },
      )
    },
    remove: (after: () => void) => run((client) => deleteStory(client, storyId), t('admin.stories.deleted'), after),
    addChapter: (title: string) => run((client) => saveChapter(client, storyId, null, title), t('admin.stories.chapter.added')),
    renameChapter: (chapter: EditorChapter, title: string) => run((client) => saveChapter(client, storyId, chapter.id, title), t('admin.stories.saved')),
    moveChapter: (chapter: EditorChapter, position: number) => run((client) => moveChapter(client, chapter.id, position), t('admin.stories.chapter.moved')),
    setChapterStatus: (chapter: EditorChapter, status: StoryStatus) =>
      run(async (client) => {
        if (status === 'published') await publishImages(client, await chapterImageIds(client, chapter.id))
        await setChapterStatus(client, chapter.id, status)
      }, t(`admin.stories.chapter.statusDone.${status}`)),
    setDecks: (deckIds: string[]) => run((client) => setStoryDecks(client, storyId, deckIds), t('admin.stories.decks.saved')),
    deleteChapter: (chapter: EditorChapter) => run((client) => deleteChapter(client, chapter.id), t('admin.stories.chapter.deleted')),
  }
}
