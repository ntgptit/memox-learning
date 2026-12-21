import { createFileRoute } from '@tanstack/react-router'

import { EbookReaderScreen } from '@/features/ebooks/screens/ebook-reader-screen'

export const Route = createFileRoute('/_app/ebooks/$ebookId/chapters/$chapterId')({
  staticData: { nav: 'ebooks', immersive: true },
  component: EbookReaderScreen,
})
