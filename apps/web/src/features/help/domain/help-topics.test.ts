import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { FIRST_TOPIC, HELP_TOPICS } from './help-topics'
import { helpTopicIcon } from '../ui/help-topic-icons'

describe('help topics', () => {
  it('opens on a topic that exists', () => {
    expect(HELP_TOPICS.map((topic) => topic.id)).toContain(FIRST_TOPIC)
  })

  it('has unique ids, a title and a body in every language', () => {
    expect(new Set(HELP_TOPICS.map((topic) => topic.id)).size).toBe(HELP_TOPICS.length)
    for (const locale of ['vi', 'en'] as const) {
      for (const topic of HELP_TOPICS) {
        expect(MESSAGES[locale][topic.title]).not.toBe('')
        expect(MESSAGES[locale][topic.body]).not.toBe('')
      }
    }
  })

  it('gives every topic its own icon', () => {
    const icons = HELP_TOPICS.map((topic) => helpTopicIcon(topic.id))
    expect(new Set(icons).size).toBe(HELP_TOPICS.length)
  })

  it('writes no interval, count or limit into the text', () => {
    for (const topic of HELP_TOPICS) expect(MESSAGES.vi[topic.body]).not.toMatch(/\d/)
  })
})
