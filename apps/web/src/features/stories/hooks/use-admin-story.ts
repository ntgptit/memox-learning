import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import { listLanguages, listTags, type ContentTag } from '@/features/content'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { getEditorStory } from '../data/story-editor-rpc'
import { useStoryRun } from './use-story-run'

export interface StoryOptions {
  languages: { id: number; name: string }[]
  levels: ContentTag[]
  tags: ContentTag[]
}

async function readOptions(client: SupabaseClient): Promise<StoryOptions> {
  const [languages, tags] = await Promise.all([listLanguages(client), listTags(client)])
  const live = tags.filter((tag) => !tag.archived)
  return { languages, levels: live.filter((tag) => tag.kind === 'level'), tags: live.filter((tag) => tag.kind !== 'level') }
}

export function useAdminStory(storyId: string) {
  const read = useCallback((client: SupabaseClient) => getEditorStory(client, storyId), [storyId])
  const story = useServerRead(read, 'the story')
  const options = useServerRead(readOptions, 'the story choices')
  const { busy, run } = useStoryRun(story.reload)
  return { story: story.state, reload: story.reload, options: options.state, busy, run }
}
