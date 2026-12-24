import { createFileRoute, redirect } from '@tanstack/react-router'

import { parseReadSearch } from '@/features/reading'

export const Route = createFileRoute('/_app/stories/')({
  validateSearch: parseReadSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/read', search: { ...search, kind: 'story' }, replace: true })
  },
})
