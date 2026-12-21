import { createFileRoute } from '@tanstack/react-router'

import { SupportAdminScreen } from '@/features/support/screens/support-admin-screen'

function validateSearch(search: Record<string, unknown>): { c?: string; u?: string } {
  const text = (key: string) => (typeof search[key] === 'string' && search[key] !== '' ? (search[key] as string) : undefined)
  const c = text('c')
  const u = text('u')
  return { ...(c === undefined ? {} : { c }), ...(u === undefined ? {} : { u }) }
}

function SupportPage() {
  const { c, u } = Route.useSearch()
  return <SupportAdminScreen key={c ?? u ?? 'inbox'} conversationId={c ?? null} newUserId={c === undefined ? (u ?? null) : null} />
}

export const Route = createFileRoute('/_admin/admin/support')({
  validateSearch,
  component: SupportPage,
})
