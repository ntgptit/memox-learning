import { useSupportEnabled, useSupportUnread } from '@/features/support'

export function useSupportDot(): boolean {
  const unread = useSupportUnread()
  return useSupportEnabled() && unread
}
