import { useAppTime } from '@/features/stats'
import { useStoryLibrarySync } from '@/features/stories'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { NotificationIntentRunner } from './notification-intent-runner'
import { PushDeviceSync } from './push-device-sync'
import { ReminderActivity } from './reminder-activity'
import { ReviewReminders } from './review-reminders'
import { SpeechProblemDialog } from './speech-problem-dialog'

function AppTime({ ownerId }: { ownerId: string }) {
  useAppTime(useLocalDatabase(), ownerId)
  return null
}

function StoryLibrarySync() {
  useStoryLibrarySync()
  return null
}

function Reminders({ ownerId }: { ownerId: string }) {
  return <ReviewReminders database={useLocalDatabase()} ownerId={ownerId} />
}

export function FrameBackground({ ownerId }: { ownerId: string }) {
  return (
    <>
      <AppTime ownerId={ownerId} />
      <StoryLibrarySync />
      <Reminders ownerId={ownerId} />
      <PushDeviceSync ownerId={ownerId} />
      <NotificationIntentRunner ownerId={ownerId} />
      <ReminderActivity ownerId={ownerId} />
      <SpeechProblemDialog />
    </>
  )
}
