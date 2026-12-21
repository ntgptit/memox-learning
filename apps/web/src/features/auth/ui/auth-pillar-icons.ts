import { BookOpenIcon, CopyIcon, FileTextIcon, UsersIcon } from 'lucide-react'

export const AUTH_PILLARS = [
  { id: 'vocab', icon: CopyIcon, label: 'auth.frame.pin.vocab' },
  { id: 'exam', icon: FileTextIcon, label: 'auth.frame.pin.exam' },
  { id: 'story', icon: BookOpenIcon, label: 'auth.frame.pin.story' },
  { id: 'class', icon: UsersIcon, label: 'auth.frame.pin.class' },
] as const
