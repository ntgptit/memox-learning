import { createFileRoute } from '@tanstack/react-router'

import { EbookDetailScreen } from '@/features/ebooks/screens/ebook-detail-screen'

export const Route = createFileRoute('/_app/ebooks/$ebookId/')({
  staticData: { nav: 'ebooks' },
  component: EbookDetailScreen,
})
