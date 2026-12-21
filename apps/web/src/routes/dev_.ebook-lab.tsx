import { createFileRoute } from '@tanstack/react-router'

import { EbookLabPage } from '@/app/dev/ebook-lab-page'

export const Route = createFileRoute('/dev_/ebook-lab')({
  component: EbookLabPage,
})
