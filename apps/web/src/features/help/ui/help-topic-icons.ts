import { ArchiveIcon, CircleHelpIcon, GraduationCapIcon, LogOutIcon, Repeat2Icon, WifiOffIcon, type LucideIcon } from 'lucide-react'

type TopicIcon = LucideIcon

const TOPIC_ICON: Readonly<Record<string, TopicIcon>> = {
  learn: GraduationCapIcon,
  review: Repeat2Icon,
  boxes: ArchiveIcon,
  offline: WifiOffIcon,
  signOut: LogOutIcon,
}

export function helpTopicIcon(id: string): TopicIcon {
  return TOPIC_ICON[id] ?? CircleHelpIcon
}
