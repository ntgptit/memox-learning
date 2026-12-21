import { describe, expect, it } from 'vitest'

import { DEFAULT_PRONUNCIATION_RULES, isPronunciationRule, spokenText } from './pronunciation-rules'

describe('spokenText (BR-TTSE-020)', () => {
  it('removes a round bracket group with the whitespace around it', () => {
    expect(spokenText('a (b) c')).toBe('ac')
  })

  it('removes each bracket kind with its surrounding whitespace', () => {
    expect(spokenText('x [y] {z} <w> v')).toBe('xv')
  })

  it('leaves the remainder of nested brackets', () => {
    expect(spokenText('(a (b) c)')).toBe('c)')
  })

  it('collapses runs of whitespace, trims the ends and keeps a lone tab or line break', () => {
    expect(spokenText('  two   spaces\tand\nbreaks ')).toBe('two spaces\tand\nbreaks')
  })

  it('turns a run of two tabs or two line breaks into one space', () => {
    expect(spokenText('a\t\tb')).toBe('a b')
    expect(spokenText('a\n\nb')).toBe('a b')
  })

  it('applies the rules in the fixed order round, curly, box, angle', () => {
    expect(spokenText('{[x}]')).toBe(']')
    expect(spokenText('{[x}]', ['box', 'curly'])).toBe(']')
  })

  it('does not treat a non-breaking space as whitespace (Java \\s is ASCII only)', () => {
    expect(spokenText('a  b')).toBe('a  b')
    expect(spokenText(' a ')).toBe(' a ')
  })

  it('turns a whitespace-only text into the empty string', () => {
    expect(spokenText('   ')).toBe('')
    expect(spokenText('')).toBe('')
  })

  it('with an empty rule list keeps the brackets but still collapses the spaces', () => {
    expect(spokenText('a (b)  c', [])).toBe('a (b) c')
  })

  it('with only the angle rule keeps round and box brackets', () => {
    expect(spokenText('(a) <b> [c]', ['angle'])).toBe('(a)[c]')
  })

  it('does not let a bracket group span a line break', () => {
    expect(spokenText('a (b\nc) d')).toBe('a (b\nc) d')
  })
})

describe('pronunciation rule defaults (BR-TTSE-035)', () => {
  it('are all four rules', () => {
    expect([...DEFAULT_PRONUNCIATION_RULES].sort()).toEqual(['angle', 'box', 'curly', 'round'])
    expect(['round', 'curly', 'box', 'angle'].every(isPronunciationRule)).toBe(true)
    expect(isPronunciationRule('square')).toBe(false)
  })
})
