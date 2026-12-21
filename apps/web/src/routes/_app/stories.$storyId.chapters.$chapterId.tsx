import { createFileRoute } from '@tanstack/react-router'

import { StoryReaderScreen } from '@/features/stories/screens/story-reader-screen'

export const Route = createFileRoute('/_app/stories/$storyId/chapters/$chapterId')({
  staticData: { nav: 'stories', immersive: true },
  component: StoryReaderScreen,
})
