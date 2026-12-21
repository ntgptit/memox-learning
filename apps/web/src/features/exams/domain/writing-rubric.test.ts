import { describe, expect, it } from 'vitest'

import { endingStyleOf, evaluateWritingRubricLocal } from './writing-rubric'

const SHORT_TASK = { minChars: 40, maxChars: 120 }
const LONG_TASK = { minChars: 60, maxChars: 600 }

const GOOD = '최근 1인 가구가 늘고 있다. 그 원인은 결혼에 대한 인식 변화이다.\n또한 경제적 여유가 있는 사람도 많아졌다. 따라서 앞으로 소형 주택 수요가 증가할 것이다.\n결론적으로 사회 제도를 바꿀 필요가 있다.'

describe('evaluateWritingRubricLocal', () => {
  it('scores a well-formed formal writing high on every criterion', () => {
    const result = evaluateWritingRubricLocal(GOOD, LONG_TASK)
    expect(result).toMatchObject({ source: 'local', zone: 'optimal', paragraphCount: 3, endingStyle: 'written', issues: [] })
    expect(result.connectorCount).toBeGreaterThanOrEqual(3)
    expect(result.criteria.taskFulfillment).toBe(100)
    expect(result.criteria.mechanics).toBe(100)
    expect(result.overallPercent).toBeGreaterThanOrEqual(90)
  })

  it('flags spoken endings, missing connectors, short length and mechanics', () => {
    const result = evaluateWritingRubricLocal('저는 학생입니다  그리고 학교에 가요 .', SHORT_TASK)
    expect(result.issues).toEqual(expect.arrayContaining(['too_short', 'few_connectors', 'spoken_ending', 'double_space', 'space_before_punctuation']))
    expect(result.endingStyle).toBe('spoken')
    expect(result.criteria.vocabularyGrammar).toBeLessThan(50)
    expect(result.criteria.mechanics).toBeLessThan(100)
    expect(result.overallPercent).toBeLessThan(evaluateWritingRubricLocal(GOOD, LONG_TASK).overallPercent)
  })

  it('asks a long task for paragraphs and punishes an over-long one', () => {
    const oneParagraph = evaluateWritingRubricLocal(GOOD.replace(/\n/g, ' '), LONG_TASK)
    expect(oneParagraph.issues).toContain('few_paragraphs')
    const over = evaluateWritingRubricLocal(`${'가나다라마바사 '.repeat(20)}끝이다.`, SHORT_TASK)
    expect(over.zone).toBe('over')
    expect(over.issues).toEqual(expect.arrayContaining(['too_long', 'repetitive_vocabulary']))
    expect(over.criteria.taskFulfillment).toBeLessThan(100)
  })

  it('gives an empty writing zero and one issue only', () => {
    expect(evaluateWritingRubricLocal('  ', SHORT_TASK)).toMatchObject({ overallPercent: 0, issues: ['empty'], criteria: { taskFulfillment: 0, coherence: 0, vocabularyGrammar: 0, mechanics: 0 } })
  })

  it('tells written, spoken and mixed sentence endings apart', () => {
    expect(endingStyleOf('나는 간다. 너는 온다.')).toBe('written')
    expect(endingStyleOf('저는 갑니다. 너는 와요?')).toBe('spoken')
    expect(endingStyleOf('나는 간다. 너는 와요.')).toBe('mixed')
    expect(endingStyleOf('hello')).toBe('unknown')
  })
})
