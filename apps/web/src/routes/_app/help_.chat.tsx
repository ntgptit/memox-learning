import { createFileRoute } from '@tanstack/react-router'

import { SupportChatScreen } from '@/features/support/screens/support-chat-screen'

export const Route = createFileRoute('/_app/help_/chat')({
  component: SupportChatScreen,
  staticData: { nav: 'help', form: true, title: 'support.chat.title' },
})
