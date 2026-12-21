/**
 * Which notification kinds are pushed to a closed app, and the words shown. The text is fixed on purpose and never carries the
 * notification's own content (a support reply's text stays inside the app, rule SUP-10). Adding a kind here is the owner's decision
 * (notifications.md N8: which kinds are pushed): support.reply, and support.new_message for support agents (support-chat.md SUP-20).
 */
export interface PushMessage {
  title: string
  body: string
  /** In-app path opened when the notification is tapped. */
  url: string
}

export const PUSH_MESSAGES: Readonly<Record<string, PushMessage>> = {
  'support.reply': { title: 'MemoX', body: 'Đội hỗ trợ đã trả lời bạn', url: '/help/chat' },
  'support.new_message': { title: 'MemoX', body: 'Có tin nhắn hỗ trợ mới', url: '/admin/support' },
}

/**
 * How long a push service keeps a Web Push for a device that is offline, by notification kind (design 2026-12-18 section 3.5).
 * A topic makes the service keep only the latest message of that topic, so a reminder never arrives as a backlog.
 */
export interface WebPushDelivery {
  ttlSeconds: number
  topic?: string
}

const DEFAULT_WEB_PUSH_DELIVERY: WebPushDelivery = { ttlSeconds: 60 * 60 * 24 }

const WEB_PUSH_DELIVERY: Readonly<Record<string, WebPushDelivery>> = {
  'support.reply': DEFAULT_WEB_PUSH_DELIVERY,
  'srs.review_reminder': { ttlSeconds: 30 * 60, topic: 'srs-reminder' },
}

export function webPushDelivery(kind: string): WebPushDelivery {
  return { ...(WEB_PUSH_DELIVERY[kind] ?? DEFAULT_WEB_PUSH_DELIVERY) }
}
