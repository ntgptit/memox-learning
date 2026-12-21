import { describe, expect, it } from 'vitest'

import { PUSH_MESSAGES, webPushDelivery } from './messages.ts'

describe('webPushDelivery', () => {
  it('keeps a support reply for 24 hours', () => {
    expect(webPushDelivery('support.reply')).toEqual({ ttlSeconds: 86_400 })
  })

  it('keeps a review reminder for 30 minutes under one topic, so a device back online gets only the latest', () => {
    expect(webPushDelivery('srs.review_reminder')).toEqual({ ttlSeconds: 1_800, topic: 'srs-reminder' })
  })

  it('gives a kind without its own rule the 24 hours of the push function', () => {
    expect(webPushDelivery('class.invite')).toEqual({ ttlSeconds: 86_400 })
  })
})

describe('PUSH_MESSAGES', () => {
  it('tells a support agent about a new message with fixed text only, opening the support inbox (support-chat.md SUP-20)', () => {
    expect(PUSH_MESSAGES['support.new_message']).toEqual({ title: 'MemoX', body: 'Có tin nhắn hỗ trợ mới', url: '/admin/support' })
    expect(webPushDelivery('support.new_message')).toEqual({ ttlSeconds: 86_400 })
  })
})
