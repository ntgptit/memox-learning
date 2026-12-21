import { describe, expect, it } from 'vitest'

import { checkMediaRuleDraft, emptyMediaRuleDraft, formatLimit, mediaRuleDraftOf, sniffFormatsOf } from './media-rule-draft'

const webp = { mimeType: 'image/webp', kind: 'image' as const, extension: 'webp', maxBytes: 5242880, sniffFormat: 'webp' as const, usage: 3 }

describe('sniffFormatsOf', () => {
  it('offers only the formats the media function checks that fit the kind', () => {
    expect(sniffFormatsOf('image')).toEqual(['png', 'jpeg', 'webp'])
    expect(sniffFormatsOf('audio')).toEqual(['mp3', 'wav', 'ogg', 'mp4', 'webm'])
    expect(sniffFormatsOf('video')).toEqual(['mp4', 'webm'])
    expect(sniffFormatsOf('document')).toEqual(['pdf'])
  })
})

describe('checkMediaRuleDraft', () => {
  it('turns a new type into the RPC input, the limit in bytes', () => {
    const draft = { ...emptyMediaRuleDraft(), mimeType: ' audio/x-m4a ', kind: 'audio' as const, extension: 'm4a', sniffFormat: 'mp4' as const, limitMb: '20' }
    expect(checkMediaRuleDraft(draft)).toEqual({ ok: true, input: { mimeType: 'audio/x-m4a', kind: 'audio', extension: 'm4a', maxBytes: 20971520, sniffFormat: 'mp4' } })
  })

  it('reads a decimal limit with a comma or a dot', () => {
    const draft = { ...mediaRuleDraftOf(webp), limitMb: '2,5' }
    expect(checkMediaRuleDraft(draft)).toMatchObject({ ok: true, input: { maxBytes: 2621440 } })
  })

  it('reports a wrong MIME, extension, a format that does not fit the kind, and a limit outside 1 byte to 500 MiB', () => {
    const draft = { ...emptyMediaRuleDraft(), mimeType: 'Image/GIF', kind: 'image' as const, extension: 'g', sniffFormat: 'pdf' as const, limitMb: '501' }
    expect(checkMediaRuleDraft(draft)).toEqual({ ok: false, problems: ['mimeType', 'extension', 'sniffFormat', 'limit'] })
    expect(checkMediaRuleDraft({ ...mediaRuleDraftOf(webp), limitMb: '0' })).toEqual({ ok: false, problems: ['limit'] })
    expect(checkMediaRuleDraft({ ...mediaRuleDraftOf(webp), limitMb: 'nhiều' })).toEqual({ ok: false, problems: ['limit'] })
  })

  it('refuses a MIME type the format is not, or whose top-level type is not the kind', () => {
    const draft = (mimeType: string, kind: 'image' | 'audio' | 'video' | 'document', sniffFormat: 'png' | 'pdf' | 'mp3' | 'webm' | 'wav') => ({ ...emptyMediaRuleDraft(), mimeType, kind, extension: sniffFormat, sniffFormat, limitMb: '5' })
    expect(checkMediaRuleDraft(draft('text/html', 'image', 'png'))).toEqual({ ok: false, problems: ['mimeType'] })
    expect(checkMediaRuleDraft(draft('image/svg+xml', 'image', 'png'))).toEqual({ ok: false, problems: ['mimeType'] })
    expect(checkMediaRuleDraft(draft('application/javascript', 'document', 'pdf'))).toEqual({ ok: false, problems: ['mimeType'] })
    expect(checkMediaRuleDraft(draft('application/x-msdownload', 'audio', 'mp3'))).toEqual({ ok: false, problems: ['mimeType'] })
    expect(checkMediaRuleDraft(draft('audio/webm', 'video', 'webm'))).toEqual({ ok: false, problems: ['mimeType'] })
    expect(checkMediaRuleDraft(draft('audio/x-wav', 'audio', 'wav'))).toMatchObject({ ok: true })
  })

  it('refuses an extension the format is not saved under, so the public file is never .html, .js or .exe', () => {
    const draft = (mimeType: string, kind: 'image' | 'audio', extension: string, sniffFormat: 'png' | 'jpeg' | 'wav' | 'ogg' | 'mp3') => ({ ...emptyMediaRuleDraft(), mimeType, kind, extension, sniffFormat, limitMb: '5' })
    for (const extension of ['html', 'js', 'exe', 'svg']) expect(checkMediaRuleDraft(draft('image/png', 'image', extension, 'png'))).toEqual({ ok: false, problems: ['extension'] })
    expect(checkMediaRuleDraft(draft('image/jpeg', 'image', 'png', 'jpeg'))).toEqual({ ok: false, problems: ['extension'] })
    expect(checkMediaRuleDraft(draft('audio/wav', 'audio', 'mp3', 'wav'))).toEqual({ ok: false, problems: ['extension'] })
    expect(checkMediaRuleDraft(draft('audio/mp3', 'audio', 'html', 'mp3'))).toEqual({ ok: false, problems: ['extension'] })
    expect(checkMediaRuleDraft(draft('image/jpeg', 'image', 'jpeg', 'jpeg'))).toMatchObject({ ok: true })
    expect(checkMediaRuleDraft(draft('image/jpeg', 'image', 'jpg', 'jpeg'))).toMatchObject({ ok: true })
    expect(checkMediaRuleDraft(draft('audio/ogg', 'audio', 'oga', 'ogg'))).toMatchObject({ ok: true })
  })

  it('keeps every field of an existing type and only changes the limit', () => {
    const draft = mediaRuleDraftOf(webp)
    expect(draft).toEqual({ existing: true, mimeType: 'image/webp', kind: 'image', extension: 'webp', sniffFormat: 'webp', limitMb: '5', storedMaxBytes: 5242880 })
  })

  it('sends the stored limit unchanged when the rounded value shown was not edited', () => {
    const odd = { ...webp, maxBytes: 1500000 }
    expect(mediaRuleDraftOf(odd).limitMb).toBe('1.43')
    expect(checkMediaRuleDraft(mediaRuleDraftOf(odd))).toMatchObject({ ok: true, input: { maxBytes: 1500000 } })
    expect(checkMediaRuleDraft({ ...mediaRuleDraftOf(odd), limitMb: '1.5' })).toMatchObject({ ok: true, input: { maxBytes: 1572864 } })
  })
})

describe('formatLimit', () => {
  it('writes a limit in MB, or KB under one MB', () => {
    expect(formatLimit(104857600, 'vi')).toBe('100 MB')
    expect(formatLimit(2621440, 'en')).toBe('2.5 MB')
    expect(formatLimit(2621440, 'vi')).toBe('2,5 MB')
    expect(formatLimit(512, 'en')).toBe('0.5 KB')
  })
})
