/// <reference types="node" />
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { EBOOK_CONTENT_STREAM, EXAM_CONTENT_STREAM, STORY_CONTENT_STREAM, STORY_READING_STREAM } from './sync-stream-names'

const root = new URL('../../../../../', import.meta.url)

function configuredStreams(): string[] {
  const lines = readFileSync(new URL('powersync/sync-config.yaml', root), 'utf8').split('\n')
  const start = lines.findIndex((line) => line.trimEnd() === 'streams:')
  if (start === -1) throw new Error('powersync/sync-config.yaml has no `streams:` block')
  const names: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break
    const key = /^ {2}(\w+):\s*$/.exec(line)?.[1]
    if (key !== undefined) names.push(key)
  }
  return names
}

describe('the streams the client subscribes to exist in the sync config', () => {
  it('reads the stream names of the config', () => {
    expect(configuredStreams()).toContain('global_exam_catalogue')
  })

  it('subscribes to the exam, story, and ebook content streams by the names the config gives them', () => {
    const streams = configuredStreams()
    expect(streams).toContain(EXAM_CONTENT_STREAM)
    expect(streams).toContain(STORY_CONTENT_STREAM)
    expect(streams).toContain(STORY_READING_STREAM)
    expect(streams).toContain(EBOOK_CONTENT_STREAM)
    expect(streams).toContain('global_ebook_catalogue')
    expect(streams).toContain('user_ebooks')
  })
})
