import { describe, expect, it } from 'vitest'

import { addAnswers, completeQuestionCount, blankGroup, framePoints, hasPictureQuestions, pointsOfNumber, questionContentAt, optionsWithPictures, groupRange, instructionRange, rangeMismatch, blankQuestion, formatTimestamp, mediaToPublish, nextQuestionPoints, parseTimestamp, questionProblems, splitAnswers, type ExamAuthoring, type MediaRef } from './exam-authoring'

const media = (id: string, status: MediaRef['status'] = 'draft'): MediaRef => ({ id, name: `${id}.png`, kind: 'image', status })

function authoring(points: number[] | null, questionsInGroup: number): ExamAuthoring {
  const question = blankQuestion({ optionKind: 'text' }, 1)
  return {
    exam: { id: 'e1', title: 'Đề', code: 'de', status: 'draft', audioMode: null, audioMedia: null, personal: false, kind: 'test', kindLocked: false },
    frame: { formatCode: 'topik-i', formatName: 'TOPIK I', skill: 'reading', questionCount: 3, durationSeconds: 600, maxScore: 11, points },
    groups: [
      {
        ...blankGroup('text'),
        id: 'g1',
        position: 1,
        firstNumber: 1,
        questions: Array.from({ length: questionsInGroup }, (_, index) => ({ ...question, id: `q${index}`, number: index + 1 })),
      },
    ],
  }
}

describe('points of the next question', () => {
  it('come from the frame at the number the question will take', () => {
    expect(nextQuestionPoints(authoring([4, 4, 3], 2), 'g1')).toBe(3)
    expect(nextQuestionPoints(authoring([4, 4, 3], 0), 'g1')).toBe(4)
  })

  it('take the last points past the end of the frame, and 1 without points', () => {
    expect(nextQuestionPoints(authoring([4, 4, 3], 5), 'g1')).toBe(3)
    expect(nextQuestionPoints(authoring(null, 1), 'g1')).toBe(1)
  })
})

describe('timestamps', () => {
  it('read minutes and seconds, or seconds alone', () => {
    expect(parseTimestamp('1:05')).toBe(65000)
    expect(parseTimestamp('61')).toBe(61000)
    expect(parseTimestamp('1:02:03')).toBe(3723000)
    expect(parseTimestamp(' 0:00 ')).toBe(0)
  })

  it('refuse what is not a time', () => {
    expect(parseTimestamp('1:5')).toBeNull()
    expect(parseTimestamp('1:60')).toBeNull()
    expect(parseTimestamp('')).toBeNull()
    expect(parseTimestamp('abc')).toBeNull()
  })

  it('write minutes and two-digit seconds', () => {
    expect(formatTimestamp(65000)).toBe('1:05')
    expect(formatTimestamp(0)).toBe('0:00')
    expect(formatTimestamp(3723000)).toBe('1:02:03')
    expect(formatTimestamp(null)).toBe('')
  })
})

describe('question problems', () => {
  it('ask for a picture on every option of a picture group', () => {
    const draft = { ...blankQuestion({ optionKind: 'image' }, 4), prompt: 'Câu', correct: 1 }
    expect(questionProblems(draft, { optionKind: 'image', promptMode: 'shown' })).toContain('optionImage')
    const full = { ...draft, options: draft.options.map((option, index) => ({ ...option, media: media(`m${index}`) })) }
    expect(questionProblems(full, { optionKind: 'image', promptMode: 'shown' })).toEqual([])
  })

  it('ask for text on every option of a text group, and the caption of a picture with text', () => {
    const draft = { ...blankQuestion({ optionKind: 'text' }, 4), prompt: 'Câu', correct: 2 }
    expect(questionProblems(draft, { optionKind: 'text', promptMode: 'shown' })).toEqual(['optionText'])
    const pictures = { ...draft, options: draft.options.map((option, index) => ({ ...option, media: media(`m${index}`) })) }
    expect(questionProblems(pictures, { optionKind: 'image_text', promptMode: 'shown' })).toEqual(['optionText'])
  })

  it('let the prompt go empty when the paper prints only the number', () => {
    const draft = { ...blankQuestion({ optionKind: 'text' }, 4), correct: 1, options: ['가', '나', '다', '라'].map((body) => ({ body, media: null })) }
    expect(questionProblems(draft, { optionKind: 'text', promptMode: 'hidden' })).toEqual([])
    expect(questionProblems(draft, { optionKind: 'text', promptMode: 'shown' })).toEqual(['prompt'])
  })

  it('take a picture of the question for its text', () => {
    const draft = { ...blankQuestion({ optionKind: 'text' }, 4), correct: 1, options: ['구두', '우산', '자전거', '선풍기'].map((body) => ({ body, media: null })) }
    expect(questionProblems(draft, { optionKind: 'text', promptMode: 'shown' })).toEqual(['prompt'])
    expect(questionProblems({ ...draft, media: media('stem') }, { optionKind: 'text', promptMode: 'shown' })).toEqual([])
  })

  it('name a missing answer, of either type', () => {
    const mcq = { ...blankQuestion({ optionKind: 'text' }, 4), prompt: 'Câu', options: ['가', '나'].map((body) => ({ body, media: null })) }
    expect(questionProblems(mcq, { optionKind: 'text', promptMode: 'shown' })).toEqual(['answer'])
    const fill = { ...mcq, type: 'fill' as const, options: [], accepted: [] }
    expect(questionProblems(fill, { optionKind: 'text', promptMode: 'shown' })).toEqual(['answer'])
    expect(questionProblems({ ...fill, accepted: ['답'] }, { optionKind: 'text', promptMode: 'shown' })).toEqual([])
  })
})

describe('a new question', () => {
  it('has four blank options and the points it is given', () => {
    const draft = blankQuestion({ optionKind: 'image' }, 3)
    expect(draft.options).toHaveLength(4)
    expect(draft.points).toBe(3)
    expect(draft.correct).toBeNull()
  })
})

describe('files to publish', () => {
  it('are the draft files of the exam, each once', () => {
    const base = authoring([4, 4, 3], 1)
    const group = base.groups[0]!
    const question = group.questions[0]!
    const withMedia: ExamAuthoring = {
      ...base,
      exam: { ...base.exam, audioMedia: { ...media('a1'), kind: 'audio' } },
      groups: [
        {
          ...group,
          media: media('a1'),
          questions: [{ ...question, media: media('p1', 'published'), options: [{ body: '', media: media('o1') }, { body: '', media: media('o1') }] }],
        },
      ],
    }
    expect(mediaToPublish(withMedia)).toEqual(['a1', 'o1'])
  })
})

describe('accepted answers', () => {
  it('split on new lines and commas, trimmed, blanks dropped', () => {
    expect(splitAnswers(' word \n\nWord\n')).toEqual(['word', 'Word'])
    expect(splitAnswers('가다, 갑니다,,\n가요')).toEqual(['가다', '갑니다', '가요'])
    expect(splitAnswers('  ')).toEqual([])
  })

  it('add new answers at the end and skip one already there, case counting', () => {
    expect(addAnswers(['word'], 'Word, word\nmore')).toEqual(['word', 'Word', 'more'])
    expect(addAnswers([], ' ')).toEqual([])
  })
})

describe('the numbers of a group', () => {
  const numbered = (firstNumber: number, numbers: number[]) => ({ firstNumber, questions: numbers.map((number) => ({ number })) })

  it('run from its first question to its last, the same for one question', () => {
    expect(groupRange(numbered(1, [1, 2]))).toEqual({ first: 1, last: 2 })
    expect(groupRange(numbered(5, [5]))).toEqual({ first: 5, last: 5 })
  })

  it('stay at the number its first question will take while it has none', () => {
    expect(groupRange(numbered(7, []))).toEqual({ first: 7, last: null })
  })
})

describe('the numbers a ※ line names', () => {
  it('read full-width and ASCII tildes, dashes, and a single number', () => {
    expect(instructionRange('※ [1～4] 다음을 듣고')).toEqual({ first: 1, last: 4 })
    expect(instructionRange('※ [15~16] 다음은')).toEqual({ first: 15, last: 16 })
    expect(instructionRange('※ [5-6]')).toEqual({ first: 5, last: 6 })
    expect(instructionRange('※ [ 7 – 8 ]')).toEqual({ first: 7, last: 8 })
    expect(instructionRange('※ ［9〜10］')).toEqual({ first: 9, last: 10 })
    expect(instructionRange('※ [3] 다음 대화를')).toEqual({ first: 3, last: 3 })
  })

  it('are none without brackets, or backwards', () => {
    expect(instructionRange('다음을 듣고 1~4')).toBeNull()
    expect(instructionRange('※ [4～1]')).toBeNull()
    expect(instructionRange('')).toBeNull()
  })
})

describe('a ※ line that disagrees with its group', () => {
  const withNumbers = (instruction: string, firstNumber: number, count: number) => ({ instruction, firstNumber, questions: Array.from({ length: count }, (_, index) => ({ number: firstNumber + index })) })

  it('agrees when the numbers match, or when the line names none', () => {
    expect(rangeMismatch(withNumbers('※ [1～4]', 1, 4))).toBeNull()
    expect(rangeMismatch(withNumbers('※ 다음을', 1, 2))).toBeNull()
  })

  it('offers the blank questions a group lacks when it starts at the right number', () => {
    expect(rangeMismatch(withNumbers('※ [1～4]', 1, 0))).toEqual({ expected: { first: 1, last: 4 }, actual: { first: 1, last: null }, missing: 4 })
    expect(rangeMismatch(withNumbers('※ [1～4]', 1, 1))?.missing).toBe(3)
  })

  it('offers none when the group sits at other numbers, or holds too many', () => {
    expect(rangeMismatch(withNumbers('※ [15～16]', 1, 2))).toEqual({ expected: { first: 15, last: 16 }, actual: { first: 1, last: 2 }, missing: 0 })
    expect(rangeMismatch(withNumbers('※ [1～2]', 1, 3))?.missing).toBe(0)
  })
})

describe('several pictures at once', () => {
  const picture = (id: string) => media(id)
  it('go on the options in order, keeping their text', () => {
    const options = [{ body: 'a', media: null }, { body: '', media: media('old') }, { body: '', media: null }, { body: 'd', media: null }]
    expect(optionsWithPictures(options, [picture('p1'), picture('p2')])).toEqual([{ body: 'a', media: picture('p1') }, { body: '', media: picture('p2') }, { body: '', media: null }, { body: 'd', media: null }])
  })

  it('add options for more pictures, up to the most a question takes', () => {
    expect(optionsWithPictures([{ body: '', media: null }, { body: '', media: null }], [picture('p1'), picture('p2'), picture('p3')]).map((option) => option.media?.id)).toEqual(['p1', 'p2', 'p3'])
    expect(optionsWithPictures([], ['a', 'b', 'c'].map(picture), 2)).toHaveLength(2)
  })
})

describe('points of a number', () => {
  it('come from the frame, the last past its end, 1 without a frame', () => {
    expect(framePoints([4, 4, 3], 3)).toBe(3)
    expect(framePoints([4, 4, 3], 9)).toBe(3)
    expect(framePoints(null, 2)).toBe(1)
  })
})

describe('questions done', () => {
  it('counts only the questions with their text and right answer, not blank ones', () => {
    const base = authoring([4, 4, 3], 4)
    const [group] = base.groups
    const [blank, ...rest] = group!.questions
    const done = { ...blank!, prompt: 'Câu hỏi', options: blank!.options.map((option, index) => ({ ...option, body: `Lựa chọn ${index + 1}` })), correct: 2 }
    const noAnswer = { ...done, id: 'q-no-answer', correct: null }
    const noText = { ...done, id: 'q-no-text', prompt: '' }
    expect(completeQuestionCount([{ ...group!, questions: [blank!, ...rest] }])).toBe(0)
    expect(completeQuestionCount([{ ...group!, questions: [done, noAnswer, noText, blank!] }])).toBe(1)
  })

  it('does not ask a prompt of a group that prints none', () => {
    const [group] = authoring(null, 1).groups
    const [question] = group!.questions
    const done = { ...question!, options: question!.options.map((option, index) => ({ ...option, body: `Lựa chọn ${index + 1}` })), correct: 1 }
    expect(completeQuestionCount([{ ...group!, promptMode: 'hidden', questions: [done] }])).toBe(1)
    expect(completeQuestionCount([{ ...group!, promptMode: 'shown', questions: [done] }])).toBe(0)
  })
})

describe('paper numbers and per-question content', () => {
  it('gives points by the place in the section, not the number the paper prints', () => {
    expect(pointsOfNumber({ points: [2, 3, 4], firstNumber: 31 }, 31)).toBe(2)
    expect(pointsOfNumber({ points: [2, 3, 4], firstNumber: 31 }, 33)).toBe(4)
    expect(pointsOfNumber({ points: [2, 3, 4] }, 2)).toBe(3)
  })

  it('reads a question’s content from its own entry, else the template’s', () => {
    const mixed = { questionContent: 'text' as const, questionContents: ['image', 'image', 'text', 'text'] as const }
    expect([0, 1, 2, 3].map((index) => questionContentAt(mixed, index))).toEqual(['image', 'image', 'text', 'text'])
    expect(questionContentAt({ questionContent: 'image', questionContents: null }, 2)).toBe('image')
    expect(hasPictureQuestions(mixed)).toBe(true)
    expect(hasPictureQuestions({ questionContent: 'image', questionContents: ['text', 'text'] })).toBe(false)
    expect(hasPictureQuestions({ questionContent: 'text' })).toBe(false)
  })
})
