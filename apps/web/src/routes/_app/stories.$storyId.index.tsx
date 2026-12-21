import { createFileRoute } from '@tanstack/react-router'

import { StoryScreen } from '@/features/stories/screens/story-screen'

export const Route = createFileRoute('/_app/stories/$storyId/')({
  staticData: { nav: 'stories' },
  component: StoryScreen,
})
