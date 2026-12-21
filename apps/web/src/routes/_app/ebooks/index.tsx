import { createFileRoute } from '@tanstack/react-router'

import { EbookShelfScreen } from '@/features/ebooks/screens/ebook-shelf-screen'

export const Route = createFileRoute('/_app/ebooks/')({
  staticData: { nav: 'ebooks' },
  component: EbookShelfScreen,
})
