import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { isReminderNotificationId, notificationIntents } from '@/app/routing/notification-intent-buffer'

import { JoinClassSheet } from '@/features/classes/screens/join-class-sheet'
import { HomeScreen } from '@/features/home/screens/home-screen'

export const Route = createFileRoute('/_app/study/')({
  staticData: { nav: 'home' },
  validateSearch: (search: Record<string, unknown>): StudySearch => ({
    ...(search.join === true || search.join === 'true' || search.join === 1 ? { join: true } : {}),
    ...(isReminderNotificationId(search.reminder) ? { reminder: search.reminder } : {}),
  }),
  component: HomePage,
})

interface StudySearch {
  join?: true
  reminder?: string
}

function HomePage() {
  const { join, reminder } = Route.useSearch()
  const navigate = Route.useNavigate()
  useEffect(() => {
    if (reminder === undefined) return
    notificationIntents.push({ kind: 'reminder', destination: '/study', notificationId: reminder })
    void navigate({ search: ({ join: keepJoin }) => (keepJoin === true ? { join: true } : {}), replace: true, resetScroll: false })
  }, [reminder, navigate])
  return (
    <>
      <HomeScreen />
      <JoinClassSheet
        open={join === true}
        onOpenChange={(open) => void navigate({ search: open ? { join: true } : {}, replace: true, resetScroll: false })}
        onJoined={(joined) => void navigate({ to: '/classes/$classId', params: { classId: joined.id } })}
      />
    </>
  )
}
