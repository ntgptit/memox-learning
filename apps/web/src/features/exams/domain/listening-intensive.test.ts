import { describe, expect, it } from 'vitest'

import { buildDictationExercise, buildDictationLine, dictationLineText, gradeDictationInput, splitTranscriptLines } from './listening-intensive'

const TRANSCRIPT = '남자: 어제 도서관에 갔어요? 책을 빌렸어요.\n여자 : 아니요, 시간이 없었어요.\n\n남: 그럼 내일 같이 가요!\n여：좋아요.'

describe('splitTranscriptLines', () => {
  it('splits by speaker and sentence and strips the speaker prefixes', () => {
    expect(splitTranscriptLines(TRANSCRIPT)).toEqual([
      { index: 0, speaker: '남자', text: '어제 도서관에 갔어요?' },
      { index: 1, speaker: '남자', text: '책을 빌렸어요.' },
      { index: 2, speaker: '여자', text: '아니요, 시간이 없었어요.' },
      { index: 3, speaker: '남', text: '그럼 내일 같이 가요!' },
      { index: 4, speaker: '여', text: '좋아요.' },
    ])
  })

  it('keeps a narration without speakers and ignores blank text', () => {
    expect(splitTranscriptLines('  다음을 듣고   물음에 답하십시오.  ')).toEqual([{ index: 0, speaker: null, text: '다음을 듣고 물음에 답하십시오.' }])
    expect(splitTranscriptLines(' \n ')).toEqual([])
  })
})

describe('buildDictationExercise', () => {
  const [first, , third] = splitTranscriptLines(TRANSCRIPT)

  it('blanks one long content word on easy and keeps punctuation outside the blank', () => {
    const line = buildDictationLine(first ?? { index: 0, speaker: null, text: '' }, 'easy')
    expect(line.blankIds).toEqual(['0-1'])
    expect(line.tokens).toEqual([
      { kind: 'text', text: '어제', joinBefore: true },
      { kind: 'blank', id: '0-1', answer: '도서관에', joinBefore: false },
      { kind: 'text', text: '갔어요?', joinBefore: false },
    ])
    expect(dictationLineText(line, (token) => token.answer)).toBe('어제 도서관에 갔어요?')
    expect(dictationLineText(line, () => '___')).toBe('어제 ___ 갔어요?')
  })

  it('blanks more words as the difficulty rises, deterministically, never a one-letter word', () => {
    const lines = splitTranscriptLines('나 는 오늘 학교에 가서 친구를 만났습니다.')
    const easy = buildDictationExercise(lines, 'easy')[0]
    const medium = buildDictationExercise(lines, 'medium')[0]
    const hard = buildDictationExercise(lines, 'hard')[0]
    expect([easy?.blankIds.length, medium?.blankIds.length, hard?.blankIds.length]).toEqual([1, 2, 3])
    expect(buildDictationExercise(lines, 'hard')).toEqual(buildDictationExercise(lines, 'hard'))
    const answers = hard?.tokens.flatMap((token) => (token.kind === 'blank' ? [token.answer] : []))
    expect(answers).not.toContain('나')
    expect(answers).not.toContain('는')
    const trailing = buildDictationLine(third ?? { index: 2, speaker: null, text: '' }, 'hard').tokens
    expect(trailing.some((token) => token.kind === 'text' && token.text === '.' && token.joinBefore)).toBe(true)
  })
})

describe('gradeDictationInput', () => {
  it('compares each blank after normalising spaces, case and edge punctuation', () => {
    const lines = buildDictationExercise(splitTranscriptLines('남자: 어제 도서관에 갔어요? 책을 빌렸어요.'), 'easy')
    const grade = gradeDictationInput(lines, { '0-1': '  도서관에 ', '1-1': '빌렸어요' })
    expect(grade).toEqual({
      blanks: [
        { id: '0-1', expected: '도서관에', actual: '  도서관에 ', correct: true },
        { id: '1-1', expected: '빌렸어요', actual: '빌렸어요', correct: true },
      ],
      correctCount: 2,
      total: 2,
      accuracyPercent: 100,
    })
    expect(gradeDictationInput(lines, { '0-1': '도서간에' })).toMatchObject({ correctCount: 0, accuracyPercent: 0 })
    expect(gradeDictationInput([], {})).toMatchObject({ total: 0, accuracyPercent: 0 })
  })
})
