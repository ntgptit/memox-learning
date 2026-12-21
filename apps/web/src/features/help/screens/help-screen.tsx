import { useSupportEnabled } from '@/features/support'

import { FIRST_TOPIC, HELP_TOPICS } from '../domain/help-topics'
import { HelpView } from '../ui/help-view'

export function HelpScreen() {
  return <HelpView topics={HELP_TOPICS} firstTopic={FIRST_TOPIC} chatEnabled={useSupportEnabled()} />
}
