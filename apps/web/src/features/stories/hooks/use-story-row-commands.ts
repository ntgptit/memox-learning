import type { SupabaseClient } from '@supabase/supabase-js'

import { publishMedia } from '@/features/media'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { deleteStory, publishDraftChapters, setStoryStatus, type EditorStoryRow } from '../data/story-editor-rpc'
import { hasUnpublishedChapters, type StoryStatus } from '../domain/story-editing'

type Run = (action: (client: SupabaseClient) => Promise<unknown>, done: string | (() => string), after?: () => void) => Promise<boolean>

interface Outcome {
  done: number
  failed: EditorStoryRow[]
}

async function eachStory(stories: readonly EditorStoryRow[], act: (story: EditorStoryRow) => Promise<void>): Promise<Outcome> {
  const outcome: Outcome = { done: 0, failed: [] }
  let lastError: unknown = null
  for (const story of stories) {
    try {
      await act(story)
      outcome.done += 1
    } catch (error) {
      outcome.failed.push(story)
      lastError = error
    }
  }
  if (outcome.done === 0 && lastError !== null) throw lastError
  return outcome
}

export function useStoryRowCommands(run: Run) {
  const t = useT()
  const toast = useToast()
  const outcome: Outcome = { done: 0, failed: [] }
  const record = (next: Outcome) => Object.assign(outcome, next)
  const sayFailed = () => {
    if (outcome.failed.length === 0) return
    toast.add({ title: t('admin.stories.bulk.failed', { count: outcome.failed.length, titles: outcome.failed.map((story) => story.title).join(', ') }), type: 'info' })
  }
  return {
    setStatus: (stories: readonly EditorStoryRow[], status: StoryStatus, withChapters = false) => {
      const chapters = { published: 0, skipped: 0 }
      const doneText = () => {
        if (withChapters && outcome.done === 1) return t('admin.stories.publishWithChapters.done', { count: chapters.published })
        if (withChapters) return t('admin.stories.bulk.publishWithChapters.done', { stories: outcome.done, count: chapters.published })
        return outcome.done === 1 ? t(`admin.stories.statusDone.${status}`) : t(`admin.stories.bulk.statusDone.${status}`, { count: outcome.done })
      }
      return run(
        async (client) =>
          record(
            await eachStory(stories, async (story) => {
              if (status === 'published' && story.coverAssetId !== null) await publishMedia(client, story.coverAssetId)
              await setStoryStatus(client, story.id, status)
              if (!withChapters || !hasUnpublishedChapters(story)) return
              const counts = await publishDraftChapters(client, story.id)
              chapters.published += counts.published
              chapters.skipped += counts.skipped
            }),
          ),
        doneText,
        () => {
          if (chapters.skipped > 0) toast.add({ title: t('admin.stories.publishChapters.skipped', { count: chapters.skipped }), type: 'info' })
          sayFailed()
        },
      )
    },
    publishDraftChapters: (stories: readonly EditorStoryRow[]) => {
      const chapters = { published: 0, skipped: 0 }
      return run(
        async (client) =>
          record(
            await eachStory(stories, async (story) => {
              const counts = await publishDraftChapters(client, story.id)
              chapters.published += counts.published
              chapters.skipped += counts.skipped
            }),
          ),
        () => t('admin.stories.publishChapters.done', { count: chapters.published }),
        () => {
          if (chapters.skipped > 0) toast.add({ title: t('admin.stories.publishChapters.skipped', { count: chapters.skipped }), type: 'info' })
          sayFailed()
        },
      )
    },
    remove: (stories: readonly EditorStoryRow[]) =>
      run(
        async (client) => record(await eachStory(stories, (story) => deleteStory(client, story.id))),
        () => (outcome.done === 1 ? t('admin.stories.deleted') : t('admin.stories.bulk.deleted', { count: outcome.done })),
        sayFailed,
      ),
  }
}
